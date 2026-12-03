import { NextResponse } from "next/server";

function getBackendApiUrl() {
  return process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";
}

function getIncomingOrigin(req: Request) {
  try {
    return new URL(req.url).origin;
  } catch {
    // Fallback for edge cases.
    const proto = req.headers.get("x-forwarded-proto") ?? "https";
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (!host) return "";
    return `${proto}://${host}`;
  }
}

/** The visitor's IP as seen by our edge (first X-Forwarded-For hop). */
function getVisitorIp(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || req.headers.get("x-real-ip") || "";
}

const UNAVAILABLE_MESSAGE =
  "We couldn't send your request right now. Please try again shortly, or reach us on WhatsApp or by email.";

export async function POST(req: Request) {
  const backend = getBackendApiUrl();
  if (!backend) {
    // Configuration detail goes to the server log, not to visitors.
    console.error("[consultation] API_URL is not configured; submissions cannot be delivered.");
    return NextResponse.json(
      { error: "SERVICE_UNAVAILABLE", message: UNAVAILABLE_MESSAGE },
      { status: 503 }
    );
  }

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "UNSUPPORTED_MEDIA_TYPE" },
      { status: 415 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const siteOrigin = getIncomingOrigin(req);
  const visitorIp = getVisitorIp(req);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(`${backend}/consultation`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "hb-technologies-frontend/1.0",
        // With the shared secret the API trusts X-Client-IP, so rate limits and
        // audit records apply to the visitor rather than to this server.
        ...(process.env.INTERNAL_API_SECRET
          ? {
              "X-Internal-Secret": process.env.INTERNAL_API_SECRET,
              ...(visitorIp ? { "X-Client-IP": visitorIp } : {}),
            }
          : {}),
        ...(siteOrigin
          ? {
              Origin: siteOrigin,
              Referer: `${siteOrigin}/`,
            }
          : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await res.text();

    return new NextResponse(text || "", {
      status: res.status,
      headers: {
        "content-type": res.headers.get("content-type") ?? "text/plain",
      },
    });
  } catch (error) {
    console.error(
      `[consultation] upstream request failed: ${error instanceof Error ? error.name : "unknown"}`
    );
    return NextResponse.json(
      { error: "UPSTREAM_UNAVAILABLE", message: UNAVAILABLE_MESSAGE },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
