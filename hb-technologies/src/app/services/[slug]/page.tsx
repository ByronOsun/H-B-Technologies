import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { services as staticServices } from "@/content/services";
import { loadSiteContent } from "@/lib/content";
import { isPublished } from "@/lib/content-schema";
import BuiltinServicePage from "@/components/ServiceDetailPage";
import Breadcrumbs from "@/components/Breadcrumbs";
import marketing from "@/styles/marketing.module.css";
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildSchemaGraph,
  buildServiceJsonLd,
  buildWebPageJsonLd,
  createServiceMetadata,
  createStaticServiceMetadata,
} from "@/lib/seo";

export const revalidate = 0;

type ServiceView = {
  slug: string;
  title: string;
  short_description: string;
  full_description: string;
  technologies: string[];
  benefits: string[];
  case_examples: string[];
  keywords: string[];
  seo_title?: string;
  seo_description?: string;
};

type Resolved =
  | { kind: "managed"; service: ServiceView }
  | { kind: "builtin"; slug: string }
  | null;

/**
 * Services edited in the admin editor always win. A managed service that is
 * unpublished is not shown at all. Built-in pages (src/content/services.ts)
 * remain only for slugs the editor does not manage.
 */
async function resolveService(slug: string): Promise<Resolved> {
  const c = await loadSiteContent();
  const item = c.services_page.items.find((s) => s.slug === slug);
  const builtin = staticServices.find((s) => s.slug === slug);

  if (item) {
    if (!isPublished(item)) return null;
    return {
      kind: "managed",
      service: {
        slug: item.slug,
        title: item.name,
        short_description: item.summary,
        full_description: item.full_description,
        technologies: item.technologies ?? [],
        benefits: item.benefits ?? [],
        case_examples: item.case_examples ?? [],
        keywords: item.keywords?.length ? item.keywords : builtin?.keywords ?? [],
        seo_title: item.seo_title?.trim() || undefined,
        seo_description: item.seo_description?.trim() || undefined,
      },
    };
  }

  return builtin ? { kind: "builtin", slug } : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolved = await resolveService(slug);
  if (!resolved) return {};
  if (resolved.kind === "builtin") return createStaticServiceMetadata(slug);

  const service = resolved.service;
  return createServiceMetadata({
    slug: service.slug,
    title: service.seo_title ?? service.title,
    description: service.seo_description ?? service.short_description,
    keywords: service.keywords,
  });
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resolved = await resolveService(slug);
  if (!resolved) notFound();
  if (resolved.kind === "builtin") return <BuiltinServicePage slug={resolved.slug} />;
  const service = resolved.service;

  const siteContent = await loadSiteContent();
  const related = siteContent.services_page.items
    .filter((s) => s.slug !== service.slug && isPublished(s))
    .slice(0, 3)
    .map((s) => ({ slug: s.slug, title: s.name }));

  const serviceUrl = absoluteUrl(`/services/${service.slug}`);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Services", path: "/services" },
    { name: service.title, path: `/services/${service.slug}` },
  ]);
  const jsonLd = buildSchemaGraph([
    buildWebPageJsonLd({
      name: `${service.title} Services`,
      description: service.short_description,
      path: `/services/${service.slug}`,
      mainEntityId: `${serviceUrl}#service`,
    }),
    buildServiceJsonLd({
      slug: service.slug,
      title: service.title,
      description: service.short_description,
    }),
    breadcrumbJsonLd,
  ]);

  return (
    <section className="section">
      <div className="container">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Services", href: "/services" }, { label: service.title }]} />
        <h1>{service.title}</h1>
        <p className={`muted ${marketing.lead}`}>{service.short_description}</p>

        <div className={marketing.twoCol}>
          <article className={`card ${marketing.pad3}`}>
            <h2 className={marketing.sectionTitle}>Overview</h2>
            <p className="muted">{service.full_description}</p>
          </article>

          <article className={`card ${marketing.pad3}`}>
            <h2 className={marketing.sectionTitle}>Technologies used</h2>
            {service.technologies.length ? (
              <ul>
                {service.technologies.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">Selected based on your requirements.</p>
            )}
          </article>

          <article className={`card ${marketing.pad3}`}>
            <h2 className={marketing.sectionTitle}>Benefits</h2>
            {service.benefits.length ? (
              <ul>
                {service.benefits.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                Security-first delivery, improved reliability, and clearer operations.
              </p>
            )}
          </article>

          <article className={`card ${marketing.pad3}`}>
            <h2 className={marketing.sectionTitle}>Case examples</h2>
            {service.case_examples.length ? (
              <ul>
                {service.case_examples.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            ) : (
              <ul>
                <li>Secure implementation with validated inputs and access control</li>
                <li>Performance and SEO improvements for production traffic</li>
                <li>Deployment hardening and monitoring for reliable operations</li>
              </ul>
            )}
          </article>
        </div>

        {related.length ? (
          <div className={`card ${marketing.pad4} ${marketing.mt4}`}>
            <h2>Related services</h2>
            <p className="muted">
              Explore additional capabilities that complement this engagement.
            </p>
            <div className={marketing.mt2}>
              {related.map((s) => (
                <Link key={s.slug} className="btn" href={`/services/${s.slug}`}>
                  {s.title}
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <div className={`card ${marketing.pad4} ${marketing.mt4}`}>
          <h2>Talk to an engineer</h2>
          <p className="muted">
            Get a scoped plan, timeline, and security considerations for this service.
          </p>
          <div className={marketing.mt2}>
            <Link className="btn btnPrimary" href="/book-consultation">
              Book a consultation
            </Link>
          </div>
        </div>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </div>
    </section>
  );
}
