import type { Metadata } from "next";

import LandingPage from "@/components/landing/LandingPage";
import { loadSiteContent } from "@/lib/content";
import { createManagedMetadata, pageSeo } from "@/lib/page-seo";
import { buildSchemaGraph, buildWebPageJsonLd } from "@/lib/seo";

export const revalidate = 0;

const SEO_FALLBACK = {
  title: "VIZIA Technologies | Secure Software, AI & Cybersecurity",
  description:
    "Build secure web platforms, AI automation, cyber security, IoT, and enterprise systems with a production-focused engineering team.",
};

export async function generateMetadata(): Promise<Metadata> {
  return createManagedMetadata(await loadSiteContent(), "home", {
    ...SEO_FALLBACK,
    path: "/",
    absoluteTitle: true,
    imageLabel: "Secure engineering partner",
    keywords: [
      "software engineering company",
      "AI development firm",
      "cyber security specialists",
      "IoT solution provider",
      "enterprise software development",
    ],
  });
}

export default async function Home() {
  const c = await loadSiteContent();
  const seo = pageSeo(c, "home", SEO_FALLBACK);
  const homeSchema = buildSchemaGraph([
    buildWebPageJsonLd({ name: seo.title, description: seo.description, path: "/" }),
  ]);

  return (
    <>
      <LandingPage content={c} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeSchema) }}
      />
    </>
  );
}
