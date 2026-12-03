import type { Metadata } from "next";
import Link from "next/link";

import { ConsultationForm } from "@/components/ConsultationForm";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import Breadcrumbs from "@/components/Breadcrumbs";
import { WHATSAPP_DEFAULT_MESSAGE } from "@/lib/whatsapp";
import { loadSiteContent } from "@/lib/content";
import { buildContactPageJsonLd, buildSchemaGraph } from "@/lib/seo";
import { createManagedMetadata, pageSeo } from "@/lib/page-seo";
import marketing from "@/styles/marketing.module.css";

export const revalidate = 0;

const SEO_FALLBACK = {
  title: "Contact Our Engineering Team",
  description:
    "Contact VIZIA Technologies to discuss secure software, AI automation, cyber security, IoT, or enterprise infrastructure projects.",
};

export async function generateMetadata(): Promise<Metadata> {
  return createManagedMetadata(await loadSiteContent(), "contact", {
    ...SEO_FALLBACK,
    path: "/contact",
    imageLabel: "Contact engineering",
    keywords: [
      "contact VIZIA Technologies",
      "software consultation",
      "cyber security consultation",
      "AI project consultation",
    ],
  });
}

export default async function ContactPage() {
  const c = await loadSiteContent();
  const CONTACT_EMAIL = c.contact.email;
  const CONTACT_PHONES = c.contact.phones;
  const page = c.contact_page;
  const seo = pageSeo(c, "contact", SEO_FALLBACK);
  const contactSchema = buildSchemaGraph([
    buildContactPageJsonLd({ name: seo.title, description: seo.description, path: "/contact" }),
  ]);

  return (
    <>
      <section className="section">
        <div className="container">
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Contact" }]} />
          <h1>{page.heading}</h1>
          {page.lead && <p className={`muted ${marketing.lead}`}>{page.lead}</p>}
        </div>
      </section>

      <section className="section" style={{ backgroundColor: "rgba(255, 255, 255, 0.02)" }}>
        <div className="container">
          <div className={marketing.twoCol}>
            <div className={`card ${marketing.pad3}`}>
              <h2 className={marketing.sectionTitle}>Send a message</h2>
              <ConsultationForm source="contact" />
            </div>

            <div className={`card ${marketing.pad3}`}>
              <h2 className={marketing.sectionTitle}>What happens next</h2>
              <ol>
                {page.next_steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
              <p className={`muted ${marketing.mt2}`}>
                Prefer a scheduled call? <Link href="/book-consultation">Book a consultation</Link> or explore our <Link href="/services">service offerings</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Details Section */}
      <section className="section">
        <div className="container">
          <div className={marketing.contactGrid}>
            <div className={`card ${marketing.pad3}`}>
              <h2 className={marketing.sectionTitle}>Email & Phone</h2>
              <div className={marketing.contactDetails}>
                <div className={marketing.contactItem}>
                  <p className={marketing.contactLabel}>Email</p>
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className={marketing.contactValue}
                  >
                    {CONTACT_EMAIL}
                  </a>
                </div>

                <div className={marketing.contactItem}>
                  <p className={marketing.contactLabel}>Phone</p>
                  <ul className={marketing.phoneList}>
                    {CONTACT_PHONES.map((phone, i) => (
                      <li key={`${phone}-${i}`}>
                        <a href={`tel:${phone.replace(/\s+/g, "")}`} className={marketing.contactValue}>
                          {phone}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className={marketing.contactItem}>
                  <p className={marketing.contactLabel}>WhatsApp</p>
                  <WhatsAppLink
                    label="Chat with Us on WhatsApp"
                    message={WHATSAPP_DEFAULT_MESSAGE}
                    ariaLabel="Chat with VIZIA Technologies on WhatsApp"
                    className={marketing.mt1}
                    number={c.contact.whatsapp}
                  />
                </div>
              </div>
            </div>

            <div className={`card ${marketing.pad3}`}>
              <h2 className={marketing.sectionTitle}>Response Time</h2>
              <ul className={marketing.responseList}>
                {page.response_times.map((r, i) => (
                  <li key={i}>
                    <strong>{r.label}:</strong> {r.value}
                  </li>
                ))}
              </ul>
              {page.response_note && (
                <p className={`muted ${marketing.mt3}`}>{page.response_note}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactSchema) }}
      />
    </>
  );
}
