import { createClient } from "@supabase/supabase-js";
import type { HeroConfig } from "@/components/HeroSection";
import { isRemovedRoute } from "@/lib/url-governance";
import { isPublished, withDefaults, type SeoPageKey } from "@/lib/content-schema";
import bundledContent from "../../public/site-content.json";

/* ── Types ────────────────────────────────────────────────────────── */

export interface NavLink {
  label: string;
  href: string;
}

export interface NavSection {
  links: NavLink[];
  ctaLabel: string;
  ctaHref: string;
}

export interface AboutCard {
  title: string;
  type: "paragraph" | "list" | "numbered-list";
  content?: string;
  items?: string[];
}

export interface AboutSection {
  heading: string;
  lead: string;
  cards: AboutCard[];
}

export interface ServicePageItem {
  slug: string;
  name: string;
  summary: string;
  full_description: string;
  technologies: string[];
  benefits: string[];
  case_examples: string[];
  /** Hidden from the site when false (missing = published). */
  published?: boolean;
  seo_title?: string;
  seo_description?: string;
  keywords?: string[];
}

export interface ServicesPageSection {
  heading: string;
  lead: string;
  items: ServicePageItem[];
}

export interface TeamMember {
  name: string;
  role: string;
  photo: string;
  bio: string;
  published?: boolean;
}

export interface TeamSection {
  enabled: boolean;
  badge: string;
  heading: string;
  intro: string;
  members: TeamMember[];
}

export interface StatItem {
  value: number;
  suffix: string;
  label: string;
}

export interface DeliverCard {
  icon: string;
  title: string;
  desc: string;
  href: string;
}

export interface WhyItem {
  icon: string;
  title: string;
  copy: string;
}

export interface IndustryItem {
  name: string;
  icon: string;
  desc: string;
}

export interface StackCategory {
  title: string;
  items: string[];
}

export interface TestimonialItem {
  quote: string;
  name: string;
  org: string;
  initials: string;
  published?: boolean;
}

export interface FooterSection {
  tagline: string;
  copyright: string;
  company_links: NavLink[];
  service_links: NavLink[];
}

export interface ContactPageSection {
  heading: string;
  lead: string;
  next_steps: string[];
  response_times: { label: string; value: string }[];
  response_note: string;
}

export interface BookPageSection {
  heading: string;
  lead: string;
  prepare: string[];
  note: string;
}

export interface PageSeo {
  title: string;
  description: string;
  /** Optional social sharing image (/path or https URL). */
  image?: string;
}

export interface SiteContent {
  nav: NavSection;
  hero: HeroConfig;
  stats: StatItem[];
  deliver: {
    badge: string;
    heading: string;
    intro: string;
    cards: DeliverCard[];
  };
  why: {
    badge: string;
    heading: string;
    intro: string;
    items: WhyItem[];
  };
  industries: {
    badge: string;
    heading: string;
    intro: string;
    items: IndustryItem[];
  };
  stack: {
    badge: string;
    heading: string;
    intro: string;
    items: StackCategory[];
  };
  testimonials: {
    badge: string;
    heading: string;
    intro: string;
    items: TestimonialItem[];
  };
  cta: {
    badge: string;
    heading: string;
    copy: string;
  };
  contact: {
    email: string;
    /** Additional numbers listed in the footer and on the Contact page. */
    phones: string[];
    /** Main number shown in the landing page header. */
    primary_phone: string;
    /** WhatsApp number, digits only with country code. */
    whatsapp: string;
  };
  footer: FooterSection;
  contact_page: ContactPageSection;
  book_page: BookPageSection;
  seo: Record<SeoPageKey, PageSeo>;
  team: TeamSection;
  about: AboutSection;
  services_page: ServicesPageSection;
}

/* ── Storage (server only) ────────────────────────────────────────── */
/*
 * One source of truth: the single `site_content` row (id = 1) in Supabase.
 * Without Supabase (local development) the editable copy is
 * public/site-content.json. The bundled copy of that file supplies defaults
 * for any section the stored content does not have yet.
 */

export const DEFAULT_CONTENT = bundledContent as unknown as SiteContent;
const CONTENT_FILE = "public/site-content.json";

export type ContentSource = "database" | "file" | "defaults";

export interface StoredContent {
  content: SiteContent;
  source: ContentSource;
  /** Changes on every save; used to detect concurrent edits. */
  version: string | null;
}

export class ContentStoreError extends Error {}

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!url || !key || url.includes("YOUR_PROJECT_ID")) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Defaults for new fields, and removed sections dropped from navigation. */
export function normalizeContent(stored: unknown): SiteContent {
  const content = withDefaults(stored, DEFAULT_CONTENT);
  return {
    ...content,
    nav: {
      ...content.nav,
      links: (content.nav?.links ?? []).filter((l) => !isRemovedRoute(l.href)),
    },
  };
}

async function readContentFile(): Promise<StoredContent | null> {
  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    const file = path.join(process.cwd(), CONTENT_FILE);
    const [raw, stat] = await Promise.all([fs.readFile(file, "utf-8"), fs.stat(file)]);
    return { content: JSON.parse(raw), source: "file", version: String(stat.mtimeMs) };
  } catch {
    return null;
  }
}

/**
 * Reads the stored (un-normalized) content.
 * strict: throw when the database is configured but cannot be read, instead
 * of falling back (the editor must never load and then overwrite with stale
 * fallback content).
 */
export async function readStoredContent({ strict = false } = {}): Promise<StoredContent> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    let failure: string | null = null;
    try {
      const { data, error } = await supabase
        .from("site_content")
        .select("content, updated_at")
        .eq("id", 1)
        .maybeSingle();
      if (error) failure = `${error.code ?? ""} ${error.message ?? ""}`.trim();
      else if (data?.content) {
        return { content: data.content, source: "database", version: data.updated_at ?? null };
      }
      // No row yet: nothing has been saved, so the defaults are the content.
      else return { content: DEFAULT_CONTENT, source: "defaults", version: null };
    } catch (e) {
      failure = e instanceof Error ? e.message : String(e);
    }
    console.error(`[content] Could not read site_content from Supabase: ${failure}`);
    if (strict) throw new ContentStoreError("The content database could not be read.");
    return { content: DEFAULT_CONTENT, source: "defaults", version: null };
  }

  return (await readContentFile()) ?? { content: DEFAULT_CONTENT, source: "defaults", version: null };
}

export type SaveResult =
  | { ok: true; source: "database" | "file"; version: string | null }
  | { ok: false; status: 409 | 500 | 502; error: string };

/**
 * Saves the whole content document. When `expectedVersion` is given the save
 * only succeeds if nobody else saved since that version was read.
 */
export async function writeStoredContent(content: SiteContent, expectedVersion?: string | null): Promise<SaveResult> {
  const conflict = {
    ok: false as const,
    status: 409 as const,
    error: "Someone else saved changes after you opened the editor. Reload to get the latest content, then reapply your edits.",
  };
  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();

  if (supabase) {
    try {
      if (expectedVersion) {
        // Atomic compare-and-set on updated_at
        const { data, error } = await supabase
          .from("site_content")
          .update({ content, updated_at: now })
          .eq("id", 1)
          .eq("updated_at", expectedVersion)
          .select("updated_at");
        if (error) throw error;
        if (!data?.length) return conflict;
        return { ok: true, source: "database", version: data[0].updated_at ?? now };
      }
      const current = await readStoredContent({ strict: true });
      if (current.source === "database") {
        // A stored row with a version means the editor's copy is out of date
        if (current.version) return conflict;
        // Legacy row without updated_at: no version to compare, plain update
        const { error } = await supabase
          .from("site_content")
          .update({ content, updated_at: now })
          .eq("id", 1);
        if (error) throw error;
        return { ok: true, source: "database", version: now };
      }
      const { data, error } = await supabase
        .from("site_content")
        .insert({ id: 1, content, updated_at: now })
        .select("updated_at");
      if (error) {
        if (error.code === "23505") return conflict;
        throw error;
      }
      return { ok: true, source: "database", version: data?.[0]?.updated_at ?? now };
    } catch (e) {
      const detail = e && typeof e === "object" && "message" in e ? (e as { message: string }).message : String(e);
      console.error(`[content] Save to Supabase failed: ${detail}`);
      return { ok: false, status: 502, error: "The database did not accept the save, so nothing was changed. Please try again." };
    }
  }

  try {
    const current = await readContentFile();
    if (expectedVersion && current?.version && current.version !== expectedVersion) return conflict;
    const fs = await import("fs/promises");
    const path = await import("path");
    const file = path.join(process.cwd(), CONTENT_FILE);
    await fs.writeFile(file, JSON.stringify(content, null, 2) + "\n", "utf-8");
    const stat = await fs.stat(file);
    return { ok: true, source: "file", version: String(stat.mtimeMs) };
  } catch {
    return {
      ok: false,
      status: 500,
      error: "Saving is not available: no database is configured and the file system is read-only. Add the Supabase settings to the hosting environment.",
    };
  }
}

/**
 * What visitors see: links to services that are hidden in the editor are
 * dropped from the navigation and footer so they never lead to a 404. The
 * stored content keeps them, so republishing a service restores its links.
 */
export function publicView(content: SiteContent): SiteContent {
  const hidden = new Set(
    content.services_page.items.filter((s) => !isPublished(s)).map((s) => `/services/${s.slug}`)
  );
  if (!hidden.size) return content;
  const visible = (links: NavLink[] = []) => links.filter((l) => !hidden.has(l.href.replace(/\/+$/, "")));
  return {
    ...content,
    nav: { ...content.nav, links: visible(content.nav.links) },
    footer: {
      ...content.footer,
      company_links: visible(content.footer.company_links),
      service_links: visible(content.footer.service_links),
    },
    deliver: {
      ...content.deliver,
      cards: content.deliver.cards.map((card) =>
        card.href && hidden.has(card.href) ? { ...card, href: "/services" } : card
      ),
    },
  };
}

/** Content for public pages: never throws, always complete. */
export async function loadSiteContent(): Promise<SiteContent> {
  const { content } = await readStoredContent();
  return publicView(normalizeContent(content));
}
