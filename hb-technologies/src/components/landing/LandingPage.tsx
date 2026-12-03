import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import type { NavLink, SiteContent } from "@/lib/content";
import styles from "./LandingPage.module.css";

/** Highlight the closing words of the headline in brand red. */
function splitHeadline(heading: string): [string, string] {
  const words = heading.trim().split(/\s+/);
  const accentCount = words.length > 5 ? 3 : 1;
  return [
    words.slice(0, -accentCount).join(" "),
    words.slice(-accentCount).join(" "),
  ];
}

/** "Explore VIZIA" uses the site's primary nav plus its consultation CTA. */
function exploreLinks(content: SiteContent): NavLink[] {
  const links: NavLink[] = [...content.nav.links];
  if (content.nav.ctaHref && content.nav.ctaLabel) {
    links.push({ label: content.nav.ctaLabel, href: content.nav.ctaHref });
  }
  const seen = new Set<string>();
  return links.filter((l) => (seen.has(l.href) ? false : (seen.add(l.href), true)));
}

export default function LandingPage({ content }: { content: SiteContent }) {
  const slide = content.hero.slides[0];
  const heading = slide?.heading ?? "Build Secure, Scalable Systems That Outperform in Production.";
  const [lead, accent] = splitHeadline(heading);
  // Managed under Site settings → Contact details in the admin editor
  const email = content.contact.email;
  const phone = content.contact.primary_phone || content.contact.phones[0] || "";
  const links = exploreLinks(content);

  return (
    <div className={styles.landing} data-landing-page="">
      {/* ── Header ── */}
      <header className={styles.top}>
        <Link href="/" className={styles.brand} aria-label="VIZIA Technologies home">
          <Image
            src="/vizia-logo.png"
            alt=""
            width={349}
            height={285}
            className={styles.logo}
            loading="eager"
            sizes="64px"
          />
          <span className={styles.wordmark} aria-hidden="true">
            <span className={styles.wordName}>
              <span className={styles.wordV}>V</span>IZIA
            </span>
            <span className={styles.wordSub}>Technologies</span>
          </span>
        </Link>

        <ul className={styles.contact} aria-label="Contact VIZIA Technologies">
          <li>
            <a href={`mailto:${email}`} className={styles.contactLink} aria-label={`Email ${email}`}>
              <span className={styles.contactIcon} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
                </svg>
              </span>
              <span className={styles.contactText}>{email}</span>
            </a>
          </li>
          {phone && (
            <li>
              <a href={`tel:${phone.replace(/\s+/g, "")}`} className={styles.contactLink} aria-label={`Call ${phone}`}>
                <span className={styles.contactIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z" />
                  </svg>
                </span>
                <span className={styles.contactText}>{phone}</span>
              </a>
            </li>
          )}
          <li>
            <WhatsAppLink
              label="WhatsApp"
              variant="inline"
              className={styles.whatsapp}
              number={content.contact.whatsapp}
            />
          </li>
        </ul>
      </header>

      {/* ── Stage: hero visual, headline, Explore VIZIA ── */}
      <section className={styles.stage} aria-labelledby="landing-heading">
        <div className={styles.visual}>
          <Image
            src="/landing/enter-doorway.svg"
            alt="Illustration of a keyboard whose red Enter key opens into a glowing doorway, with a person walking through it"
            fill
            unoptimized
            loading="eager"
            fetchPriority="high"
            sizes="100vw"
            className={styles.visualImg}
          />
        </div>

        <div className={styles.bottom}>
          <div className={styles.copy}>
            {slide?.badge && <p className={styles.eyebrow}>{slide.badge}</p>}
            <h1 id="landing-heading" className={styles.headline}>
              {lead && <>{lead} </>}
              <span className={styles.accent}>{accent}</span>
            </h1>
            <div className={styles.support}>
              {slide?.subheading && <p className={styles.sub}>{slide.subheading}</p>}
              {slide?.ctaPrimary && (
                <Link href={slide.ctaPrimary.href} className={`btn btnPrimary ${styles.cta}`}>
                  {slide.ctaPrimary.label}
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              )}
            </div>
          </div>

          <nav className={styles.explore} aria-labelledby="explore-heading">
            <h2 id="explore-heading" className={styles.exploreTitle}>Explore VIZIA</h2>
            <ul className={styles.exploreList}>
              {links.map((l, i) => (
                <li key={l.href} style={{ "--i": i } as CSSProperties}>
                  <Link href={l.href} className={styles.exploreLink}>
                    <span className={styles.bullet} aria-hidden="true" />
                    <span className={styles.exploreLabel}>{l.label}</span>
                    <svg className={styles.arrow} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>
    </div>
  );
}
