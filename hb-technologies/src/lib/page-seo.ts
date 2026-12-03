import type { Metadata } from "next";

import type { PageSeo, SiteContent } from "@/lib/content";
import type { SeoPageKey } from "@/lib/content-schema";
import { createPageMetadata, type PageMetadataInput } from "@/lib/seo";

/**
 * The title, description and sharing image editable under "SEO" in the admin
 * editor, falling back to the page's built-in values.
 */
export function pageSeo(content: SiteContent, key: SeoPageKey, fallback: { title: string; description: string }): PageSeo {
  const stored = content.seo?.[key];
  return {
    title: stored?.title?.trim() || fallback.title,
    description: stored?.description?.trim() || fallback.description,
    image: stored?.image?.trim() || undefined,
  };
}

export function createManagedMetadata(
  content: SiteContent,
  key: SeoPageKey,
  base: PageMetadataInput
): Metadata {
  const seo = pageSeo(content, key, base);
  return createPageMetadata({
    ...base,
    title: seo.title,
    description: seo.description,
    ...(seo.image ? { images: [{ url: seo.image, alt: seo.title }] } : {}),
  });
}
