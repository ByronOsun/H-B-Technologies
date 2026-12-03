import { ConsultationForm } from "@/components/ConsultationForm";
import Breadcrumbs from "@/components/Breadcrumbs";
import type { Metadata } from "next";
import { buildSchemaGraph, buildWebPageJsonLd } from "@/lib/seo";
import { loadSiteContent } from "@/lib/content";
import { createManagedMetadata, pageSeo } from "@/lib/page-seo";
import marketing from "@/styles/marketing.module.css";

export const revalidate = 0;

const SEO_FALLBACK = {
  title: "Book a Technology Consultation",
  description:
    "Book a consultation with VIZIA Technologies to scope secure software, AI automation, cyber security, cloud, or IoT delivery.",
};

export async function generateMetadata(): Promise<Metadata> {
  return createManagedMetadata(await loadSiteContent(), "book_consultation", {
    ...SEO_FALLBACK,
    path: "/book-consultation",
    imageLabel: "Book consultation",
    keywords: [
      "book technology consultation",
      "software project consultation",
      "AI consultation",
      "cyber security consultation",
    ],
  });
}

export default async function BookConsultationPage() {
  const c = await loadSiteContent();
  const page = c.book_page;
  const seo = pageSeo(c, "book_consultation", SEO_FALLBACK);
  const bookConsultationSchema = buildSchemaGraph([
    buildWebPageJsonLd({ name: seo.title, description: seo.description, path: "/book-consultation" }),
  ]);

  return (
    <section className="section">
      <div className="container">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Book consultation" }]} />
        <h1>{page.heading}</h1>
        {page.lead && <p className={`muted ${marketing.lead}`}>{page.lead}</p>}

        <div className={marketing.twoCol}>
          <div className={`card ${marketing.pad3}`}>
            <h2 className={marketing.sectionTitle}>Request a slot</h2>
            <ConsultationForm source="book-consultation" />
          </div>

          <div className={`card ${marketing.pad3}`}>
            <h2 className={marketing.sectionTitle}>What to prepare</h2>
            <ul>
              {page.prepare.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
            {page.note && <p className="muted">{page.note}</p>}
          </div>
        </div>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(bookConsultationSchema) }}
        />
      </div>
    </section>
  );
}
