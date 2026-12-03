import LandingPage from "@/components/landing/LandingPage";
import type { SiteContent } from "@/lib/content";
import { loadSiteContent } from "@/lib/content";
import { buildSchemaGraph, buildWebPageJsonLd, createPageMetadata } from "@/lib/seo";

export const revalidate = 0;

export const metadata = createPageMetadata({
  title: "VIZIA Technologies | Secure Software, AI & Cybersecurity",
  description:
    "Build secure web platforms, AI automation, cyber security, IoT, and enterprise systems with a production-focused engineering team.",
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

const homeSchema = buildSchemaGraph([
  buildWebPageJsonLd({
    name: "VIZIA Technologies | Secure Software, AI & Cybersecurity",
    description:
      "Build secure web platforms, AI automation, cyber security, IoT, and enterprise systems with a production-focused engineering team.",
    path: "/",
  }),
]);

export default async function Home() {
  const c: SiteContent = await loadSiteContent();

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
