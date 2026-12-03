const { supabaseAdmin } = require("../config/supabase");
const { sendConsultationEmail } = require("../config/email");
const { sendConsultationWhatsAppNotification } = require("../config/whatsapp");
const {
  logEmailEvent,
  logWhatsAppEvent,
  logApiError,
  logConsultationEvent,
  logSecurityEvent,
} = require("../utils/logger");
const { getClientIp } = require("../utils/clientIp");

const DUPLICATE_CHECK_WINDOW = 5 * 60 * 1000; // 5 minutes in milliseconds
const recentSubmissions = new Map(); // In-memory cache for duplicate detection

function submissionKey(email, ip) {
  return `${String(email).toLowerCase()}:${ip}`;
}

/**
 * Check if this email/IP pair already submitted within the window.
 * @param {string} email - Requester email
 * @param {string} ip - Client IP
 * @returns {boolean} True if duplicate detected
 */
function isDuplicateSubmission(email, ip) {
  const lastSubmission = recentSubmissions.get(submissionKey(email, ip));
  return Boolean(lastSubmission && Date.now() - lastSubmission < DUPLICATE_CHECK_WINDOW);
}

/**
 * Record a successfully stored submission. Called only after the insert
 * succeeds, so a failed attempt never blocks the visitor from retrying.
 */
function recordSubmission(email, ip) {
  recentSubmissions.set(submissionKey(email, ip), Date.now());

  // Clean up old entries every 100 submissions
  if (recentSubmissions.size > 100) {
    const cutoff = Date.now() - DUPLICATE_CHECK_WINDOW;
    for (const [k, v] of recentSubmissions) {
      if (v < cutoff) {
        recentSubmissions.delete(k);
      }
    }
  }

  return false;
}

async function createConsultation(req, res) {
  const payload = req.validated.body;
  const clientIp = getClientIp(req);

  if (!supabaseAdmin) {
    logApiError("/consultation", new Error("Supabase not configured"), {
      ip: clientIp,
    });
    // Configuration detail is logged above; visitors get a retryable message.
    return res.status(503).json({
      error: "SERVICE_UNAVAILABLE",
      message: "We couldn't save your request right now. Please try again shortly.",
      requestId: req.id,
    });
  }

  // Check for duplicate submissions
  if (isDuplicateSubmission(payload.email, clientIp)) {
    logSecurityEvent("duplicate_submission_attempt", clientIp, {
      email: payload.email,
      requestId: req.id,
    });

    return res.status(429).json({
      error: "DUPLICATE_SUBMISSION",
      message:
        "You have already submitted a consultation request recently. Please wait a few minutes before submitting again.",
      requestId: req.id,
    });
  }

  try {
    // Insert consultation into Supabase with initial tracking fields
    const { data, error } = await supabaseAdmin
      .from("consultations")
      .insert({
        full_name: payload.name,
        email: payload.email,
        phone: payload.phone,
        company: payload.company,
        service_interest: payload.service,
        message: payload.message,
        source: payload.source,
        ip_address: clientIp,
        status: "new",
        email_sent: false,
      })
      .select("id")
      .single();

    if (error) {
      logApiError("/consultation", error, {
        email: payload.email,
        requestId: req.id,
      });

      // Details stay in the server log; the visitor gets a retryable message.
      return res.status(500).json({
        error: "SUBMISSION_FAILED",
        message: "We couldn't save your request. Please try again in a moment.",
        requestId: req.id,
      });
    }

    const consultationId = data?.id;
    recordSubmission(payload.email, clientIp);

    /** Update only the row created by this request. */
    const updateThisConsultation = (fields, context) => {
      if (!consultationId) return;
      supabaseAdmin
        .from("consultations")
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("id", consultationId)
        .then(
          ({ error: updateError }) => {
            if (updateError) {
              logApiError(`/consultation (${context})`, updateError, {
                consultationId,
                requestId: req.id,
              });
            }
          },
          (updateError) => {
            logApiError(`/consultation (${context})`, updateError, {
              consultationId,
              requestId: req.id,
            });
          }
        );
    };

    logConsultationEvent("submitted", payload, {
      ip: clientIp,
      requestId: req.id,
    });

    // Send email notification (fire-and-forget, don't block response)
    sendConsultationEmail(
      {
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        company: payload.company,
        service: payload.service,
        message: payload.message,
        source: payload.source,
      },
      clientIp
    )
      .then((result) => {
        if (result.sent) {
          logEmailEvent("sent", payload.email, {
            messageId: result.messageId,
            consultationId,
            requestId: req.id,
          });

          updateThisConsultation(
            { email_sent: true, email_sent_at: new Date().toISOString(), email_error: null },
            "email status update"
          );
        } else {
          logEmailEvent("failed", payload.email, {
            error: result.error,
            consultationId,
            requestId: req.id,
          });

          updateThisConsultation(
            { email_sent: false, email_error: String(result.error || "unknown").slice(0, 500) },
            "email error update"
          );
        }
      })
      .catch((error) => {
        logApiError("/consultation (email notification)", error, {
          email: payload.email,
          requestId: req.id,
        });
        // Log but don't fail the submission
      });

    // Send WhatsApp notification to the business (fire-and-forget, don't block response)
    sendConsultationWhatsAppNotification(
      {
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        company: payload.company,
        service: payload.service,
        message: payload.message,
        source: payload.source,
      },
      clientIp,
      req.id
    )
      .then((result) => {
        if (result.sent) {
          logWhatsAppEvent("sent", process.env.WHATSAPP_RECIPIENT_NUMBER || "", {
            messageId: result.messageId,
            consultationId,
            requestId: req.id,
          });
        } else if (!result.skipped) {
          logWhatsAppEvent("failed", process.env.WHATSAPP_RECIPIENT_NUMBER || "", {
            error: result.error,
            consultationId,
            requestId: req.id,
          });
        }
      })
      .catch((error) => {
        logApiError("/consultation (whatsapp notification)", error, {
          email: payload.email,
          requestId: req.id,
        });
      });

    return res.status(201).json({
      ok: true,
      message:
        "Consultation submitted successfully. We'll review it and get back to you shortly.",
      requestId: req.id,
    });
  } catch (error) {
    logApiError("/consultation (unexpected)", error, {
      email: payload.email,
      requestId: req.id,
    });

    return res.status(500).json({
      error: "INTERNAL_ERROR",
      message: "An unexpected error occurred. Please try again later.",
      requestId: req.id,
    });
  }
}

module.exports = { createConsultation, _recentSubmissions: recentSubmissions };
