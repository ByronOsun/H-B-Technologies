import Link from "next/link";
import Image from "next/image";
import styles from "./SiteFooter.module.css";
import { WhatsAppLink } from "./WhatsAppLink";
import type { SiteContent } from "@/lib/content";

export function SiteFooter({ content }: { content: SiteContent }) {
  const { footer, contact } = content;
  return (
    <footer className={styles.footer}>
      {/* Red accent line */}
      <div className={styles.accentLine} />

      <div className={`container ${styles.grid}`}>
        {/* ── Brand column ── */}
        <div className={styles.brandCol}>
          <Link href="/" className={styles.brand}>
            <Image
              src="/vizia-logo.png"
              alt="VIZIA Technologies"
              className={styles.logoImg}
              width={320}
              height={80}
              sizes="(max-width: 879px) 240px, 320px"
            />
            <span className={styles.brandLabel}>
              <span className={styles.brandName}><span className={styles.brandV}>V</span>IZIA</span>
              <span className={styles.brandTag}>Technologies</span>
            </span>
          </Link>

          <p className={styles.tagline}>
            {footer.tagline}
          </p>

          <div className={styles.contact}>
            <p className={styles.contactLabel}>Get in touch</p>
            <div className={styles.contactLinks}>
              <a href={`mailto:${contact.email}`} className={styles.contactLink}>
                {contact.email}
              </a>
              {contact.phones.map((phone, i) => (
                <a
                  key={`${phone}-${i}`}
                  href={`tel:${phone.replace(/\s+/g, "")}`}
                  className={styles.contactLink}
                >
                  {phone}
                </a>
              ))}
              <WhatsAppLink
                label="Chat on WhatsApp"
                ariaLabel="Chat with VIZIA Technologies on WhatsApp"
                className={styles.contactLink}
                variant="inline"
                number={contact.whatsapp}
              />
            </div>
          </div>

          <p className={styles.meta}>
            © {new Date().getFullYear()} {footer.copyright}
          </p>
        </div>

        {/* ── Company links ── */}
        <div>
          <h2 className={styles.colHeading}>Company</h2>
          <nav aria-label="Footer company" className={styles.linkList}>
            {footer.company_links.map((l, i) => (
              <Link key={`${l.href}-${i}`} href={l.href} className={styles.link}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* ── Services links ── */}
        <div>
          <h2 className={styles.colHeading}>Services</h2>
          <nav aria-label="Footer services" className={styles.linkList}>
            {footer.service_links.map((l, i) => (
              <Link key={`${l.href}-${i}`} href={l.href} className={styles.link}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
