import { loadSiteContent, type AboutCard } from "@/lib/content";
import type { Metadata } from "next";
import { buildAboutPageJsonLd, buildSchemaGraph } from "@/lib/seo";
import { createManagedMetadata, pageSeo } from "@/lib/page-seo";
import Breadcrumbs from "@/components/Breadcrumbs";
import CompanySections from "@/components/CompanySections";
import marketing from "@/styles/marketing.module.css";

const SEO_FALLBACK = {
  title: "About Our Engineering Team",
  description:
    "Meet the security-first engineering team building scalable software, AI systems, cyber security solutions, and enterprise infrastructure.",
};

export async function generateMetadata(): Promise<Metadata> {
  return createManagedMetadata(await loadSiteContent(), "about", {
    ...SEO_FALLBACK,
    path: "/about",
    imageLabel: "About VIZIA",
    keywords: [
      "about VIZIA Technologies",
      "software engineering company",
      "security-first engineering team",
      "AI development company",
    ],
  });
}

export const revalidate = 0;



export default async function AboutPage() {
  const c = await loadSiteContent();
  const about = c.about;
  const seo = pageSeo(c, "about", SEO_FALLBACK);
  const aboutSchema = buildSchemaGraph([
    buildAboutPageJsonLd({ name: seo.title, description: seo.description, path: "/about" }),
  ]);

  const pairs: [typeof about.cards[0], typeof about.cards[0] | undefined][] = [];
  for (let i = 0; i < about.cards.length; i += 2) {
    pairs.push([about.cards[i], about.cards[i + 1]]);
  }

  return (
    <>
    <section className="section">
      <div className="container">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "About" }]} />
        <h1>{about.heading}</h1>
        <p className={`muted ${marketing.lead}`}>{about.lead}</p>

        {pairs.map(([a, b], pi) => (
          <div key={pi} className={`${marketing.twoCol} ${pi > 0 ? marketing.mt3 : ""}`}>
            <AboutCard card={a} />
            {b && <AboutCard card={b} />}
          </div>
        ))}

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutSchema) }}
        />
      </div>
    </section>
    <CompanySections content={c} />
    </>
  );
}

function AboutCard({ card }: { card: AboutCard }) {
  return (
    <article className={`card ${marketing.pad3}`}>
      <h2 className={marketing.sectionTitle}>{card.title}</h2>
      {card.type === "paragraph" && (
        card.content?.split("\n\n").map((p, i) => (
          <p key={i} className={`muted ${i > 0 ? marketing.mt2 : ""}`}>{p}</p>
        ))
      )}
      {card.type === "list" && (
        <ul>
          {card.items?.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      )}
      {card.type === "numbered-list" && (
        <ol>
          {card.items?.map((item, i) => <li key={i}>{item}</li>)}
        </ol>
      )}
    </article>
  );
}
