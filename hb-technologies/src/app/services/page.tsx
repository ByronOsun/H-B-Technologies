import type { Metadata } from "next";
import Link from "next/link";
import { loadSiteContent } from "@/lib/content";
import { buildItemListJsonLd, buildSchemaGraph, buildWebPageJsonLd } from "@/lib/seo";
import { isPublished } from "@/lib/content-schema";
import { createManagedMetadata, pageSeo } from "@/lib/page-seo";
import Breadcrumbs from "@/components/Breadcrumbs";
import marketing from "@/styles/marketing.module.css";

const SEO_FALLBACK = {
  title: "Software, AI & Cybersecurity Services",
  description:
    "Explore secure web, mobile, AI, data, cloud, cyber security, IoT, automation, and network engineering services from VIZIA Technologies.",
};

export async function generateMetadata(): Promise<Metadata> {
  return createManagedMetadata(await loadSiteContent(), "services", {
    ...SEO_FALLBACK,
    path: "/services",
    imageLabel: "Technology services",
    keywords: [
      "software development services",
      "AI development services",
      "cyber security services",
      "IoT solutions",
      "network engineering services",
    ],
  });
}

export const revalidate = 0;

export default async function ServicesPage() {
  const c = await loadSiteContent();
  const { heading, lead } = c.services_page;
  const items = c.services_page.items.filter(isPublished);
  const seo = pageSeo(c, "services", SEO_FALLBACK);
  const itemListJsonLd = buildItemListJsonLd(
    "VIZIA Technologies Services",
    items.map((service) => ({
      name: service.name,
      description: service.summary,
      path: `/services/${service.slug}`,
    }))
  );
  const servicesJsonLd = buildSchemaGraph([
    buildWebPageJsonLd({ name: seo.title, description: seo.description, path: "/services" }),
    itemListJsonLd,
  ]);

  return (
    <section className="section">
      <div className="container">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Services" }]} />
        <h1>{heading}</h1>
        <p className={`muted ${marketing.lead}`}>{lead}</p>

        <div className={marketing.gridCards}>
          {items.map((s) => (
            <article key={s.slug} className="card">
              <div className={marketing.cardBody}>
                <h2 className={marketing.cardTitle}>{s.name}</h2>
                <p className={`muted ${marketing.cardDesc}`}>{s.summary}</p>
                <div className={marketing.mt2}>
                  <Link className="btn" href={`/services/${s.slug}`}>
                    Explore {s.name}
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(servicesJsonLd) }}
        />
      </div>
    </section>
  );
}
