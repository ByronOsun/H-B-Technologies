"use client";

import { useState, useSyncExternalStore } from "react";
import styles from "./CookieConsent.module.css";
import { Icon } from "@/components/Icon";

type ConsentSettings = {
  analytics: boolean;
  marketing: boolean;
  functional: boolean;
};

const defaultConsent: ConsentSettings = {
  analytics: false,
  marketing: false,
  functional: true,
};

/**
 * The banner only asks for consent when an optional tracking tool is
 * configured. Without one the site sets no tracking cookies, so there is
 * nothing to consent to and the banner stays hidden.
 */
const TRACKING_CONFIGURED = Boolean(
  process.env.NEXT_PUBLIC_GA_ID ||
    process.env.NEXT_PUBLIC_GTM_ID ||
    process.env.NEXT_PUBLIC_CLARITY_ID,
);

function getStoredConsent(): ConsentSettings {
  if (typeof window === "undefined") return defaultConsent;

  try {
    const stored = window.localStorage.getItem("analytics_consent");
    return stored ? { ...defaultConsent, ...JSON.parse(stored) } : defaultConsent;
  } catch {
    return defaultConsent;
  }
}

function subscribeToConsent(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function hasConsentChoice() {
  return Boolean(window.localStorage.getItem("analytics_consent"));
}

/**
 * CookieConsent Component
 *
 * Displays a cookie/privacy consent banner to users.
 * Allows granular control over different types of tracking.
 *
 * Features:
 * - GDPR/Privacy compliant consent management
 * - Granular category selection (analytics, marketing, functional)
 * - Persistent consent preferences (localStorage)
 * - Easy accept/reject options
 * - Professional styling
 *
 * Usage:
 * <CookieConsent />
 *
 * The component will only show if user hasn't previously made a choice.
 * If user has already consented, component remains hidden.
 */

export function CookieConsent() {
  const [dismissed, setDismissed] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [consent, setConsentState] = useState<ConsentSettings>(getStoredConsent);
  const hasChoice = useSyncExternalStore(subscribeToConsent, hasConsentChoice, () => true);
  const isVisible = TRACKING_CONFIGURED && !hasChoice && !dismissed;

  const applyConsent = (updates: Partial<ConsentSettings>) => {
    setConsentState((current) => ({ ...current, ...updates }));
    void import("@/lib/analytics-service").then(({ getAnalyticsService }) => {
      getAnalyticsService().setConsent(updates);
    });
  };

  if (!isVisible) {
    return null;
  }

  const handleAcceptAll = () => {
    applyConsent({ analytics: true, marketing: true, functional: true });
    setDismissed(true);
  };

  const handleRejectAll = () => {
    applyConsent({ analytics: false, marketing: false, functional: true });
    setDismissed(true);
  };

  // Saves the current choices (even if unchanged) so the banner stays closed
  const handleSavePreferences = () => {
    applyConsent({});
    setDismissed(true);
  };

  const toggleAnalytics = () => {
    applyConsent({ analytics: !consent.analytics });
  };

  const toggleMarketing = () => {
    applyConsent({ marketing: !consent.marketing });
  };

  return (
    <div className={styles.cookieConsentOverlay}>
      <section
        className={styles.cookieConsentBanner}
        role="region"
        aria-labelledby="cookie-consent-title"
      >
        {/* Header */}
        <div className={styles.header}>
          <h2 id="cookie-consent-title">Privacy & Cookie Preferences</h2>
          <button
            className={styles.closeButton}
            onClick={handleRejectAll}
            aria-label="Close and use essential cookies only"
          >
            <Icon name="x" />
          </button>
        </div>

        {/* Main Content */}
        {!showDetails ? (
          <div className={styles.mainContent}>
            <p className={styles.description}>
              We use cookies and similar tracking technologies to enhance your
              experience, personalize content, and analyze our traffic. Please
              select your preferences below.
            </p>

            {/* Action Buttons */}
            <div className={styles.actions}>
              <button
                className={styles.buttonAccept}
                onClick={handleAcceptAll}
              >
                Accept All
              </button>
              <button
                className={styles.buttonReject}
                onClick={handleRejectAll}
              >
                Reject All
              </button>
              <button
                className={styles.buttonDetails}
                onClick={() => setShowDetails(true)}
              >
                Customize
              </button>
            </div>

            {/* Privacy Policy Link */}
            <p className={styles.footer}>
              <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">
                View our Privacy Policy
              </a>
            </p>
          </div>
        ) : (
          <div className={styles.detailsContent}>
            <p className={styles.description}>
              Select which types of cookies you&apos;d like to accept.
            </p>

            {/* Consent Categories */}
            <div className={styles.consentCategories}>
              {/* Functional Cookies */}
              <div className={styles.consentCategory}>
                <div className={styles.categoryHeader}>
                  <input
                    type="checkbox"
                    id="functional"
                    checked={true}
                    disabled
                  />
                  <label htmlFor="functional">
                    <strong>Functional Cookies (Required)</strong>
                  </label>
                </div>
                <p className={styles.categoryDescription}>
                  Essential for website functionality. Always enabled.
                </p>
              </div>

              {/* Analytics Cookies */}
              <div className={styles.consentCategory}>
                <div className={styles.categoryHeader}>
                  <input
                    type="checkbox"
                    id="analytics"
                    checked={consent.analytics}
                    onChange={toggleAnalytics}
                  />
                  <label htmlFor="analytics">
                    <strong>Analytics Cookies</strong>
                  </label>
                </div>
                <p className={styles.categoryDescription}>
                  Help us understand how you use our website. Includes Google
                  Analytics and Microsoft Clarity.
                </p>
              </div>

              {/* Marketing Cookies */}
              <div className={styles.consentCategory}>
                <div className={styles.categoryHeader}>
                  <input
                    type="checkbox"
                    id="marketing"
                    checked={consent.marketing}
                    onChange={toggleMarketing}
                  />
                  <label htmlFor="marketing">
                    <strong>Marketing Cookies</strong>
                  </label>
                </div>
                <p className={styles.categoryDescription}>
                  Used for retargeting and personalized advertising across
                  platforms.
                </p>
              </div>
            </div>

            {/* Save Preferences */}
            <div className={styles.actions}>
              <button
                className={styles.buttonAccept}
                onClick={handleSavePreferences}
              >
                Save Preferences
              </button>
              <button
                className={styles.buttonDetails}
                onClick={() => setShowDetails(false)}
              >
                Back
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default CookieConsent;
