/**
 * Pure helpers for the site content document (no Node or Next imports, so the
 * admin editor, API routes and tests can all share them).
 */

/** Items without an explicit `published: false` are public. */
export function isPublished(item: { published?: boolean } | null | undefined): boolean {
  return !!item && item.published !== false;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/**
 * Fills sections and fields missing from stored content with the defaults.
 * Stored values always win; arrays are never merged (an edited list replaces
 * the default list). This lets content saved before a field existed keep
 * working when new editable fields are introduced.
 */
export function withDefaults<T>(stored: unknown, defaults: T): T {
  if (!isPlainObject(stored) || !isPlainObject(defaults)) {
    return (stored === undefined || stored === null ? defaults : stored) as T;
  }
  const out: Record<string, unknown> = { ...stored };
  for (const [key, def] of Object.entries(defaults)) {
    const cur = stored[key];
    if (cur === undefined || cur === null) out[key] = def;
    else if (isPlainObject(cur) && isPlainObject(def)) out[key] = withDefaults(cur, def);
  }
  return out as T;
}

/* ── Validation ──────────────────────────────────────────────────────── */

/** Internal paths, in-page anchors, https URLs, mailto: and tel: only. */
const SAFE_HREF = /^(?:\/(?!\/)\S*|#[\w-]*|https:\/\/\S+|mailto:\S+|tel:\+?[0-9]+)$/;
/** Media must come from the site itself, https, or an inline image/video. */
const SAFE_MEDIA = /^(?:\/(?!\/)\S*|https:\/\/\S+|data:(?:image|video)\/[\w.+-]+;base64,[A-Za-z0-9+/=]+)$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9][0-9 ()-]{5,19}$/;
const WHATSAPP = /^[0-9]{8,15}$/;
const MAX_STRING = 10_000;

export const SEO_PAGES = ["home", "services", "about", "contact", "book_consultation"] as const;
export type SeoPageKey = (typeof SEO_PAGES)[number];

export const ABOUT_CARD_TYPES = ["paragraph", "list", "numbered-list"] as const;

/**
 * Returns a list of human-readable problems ("where: what"), empty when the
 * content can be saved.
 */
export function validateSiteContent(body: unknown): string[] {
  const errors: string[] = [];
  const err = (where: string, what: string) => errors.push(`${where}: ${what}`);

  if (!isPlainObject(body)) return ["content: must be a JSON object"];
  const c = body;

  // Generic guard: every string anywhere stays a reasonable size
  (function walk(v: unknown, where: string) {
    if (typeof v === "string") {
      if (v.length > MAX_STRING && !v.startsWith("data:")) err(where, `is too long (max ${MAX_STRING} characters)`);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
    else if (isPlainObject(v)) for (const [k, x] of Object.entries(v)) walk(x, where ? `${where}.${k}` : k);
  })(c, "");

  const obj = (v: unknown, where: string) => {
    if (!isPlainObject(v)) { err(where, "section is missing"); return null; }
    return v;
  };
  const arr = (v: unknown, where: string) => {
    if (!Array.isArray(v)) { err(where, "must be a list"); return null; }
    return v as unknown[];
  };
  const text = (v: unknown, where: string, { required = false, max = 2000 } = {}) => {
    if (v === undefined || v === null) { if (required) err(where, "is required"); return; }
    if (typeof v !== "string") { err(where, "must be text"); return; }
    if (required && !v.trim()) err(where, "cannot be empty");
    if (v.length > max) err(where, `is too long (max ${max} characters)`);
  };
  const href = (v: unknown, where: string, required = true) => {
    if (v === undefined || v === null || v === "") { if (required) err(where, "link is required"); return; }
    if (typeof v !== "string" || !SAFE_HREF.test(v)) {
      err(where, "link must start with /, #, https://, mailto: or tel:");
    }
  };
  const media = (v: unknown, where: string) => {
    if (v === undefined || v === null || v === "") return;
    if (typeof v !== "string" || !SAFE_MEDIA.test(v)) err(where, "image must be an uploaded file, a /path or an https:// URL");
  };
  const flag = (v: unknown, where: string) => {
    if (v !== undefined && typeof v !== "boolean") err(where, "must be true or false");
  };
  const links = (v: unknown, where: string) => {
    arr(v, where)?.forEach((l, i) => {
      const o = obj(l, `${where}[${i}]`);
      if (!o) return;
      text(o.label, `${where}[${i}].label`, { required: true, max: 60 });
      href(o.href, `${where}[${i}].href`);
    });
  };
  const strings = (v: unknown, where: string, max = 500) => {
    const a = v === undefined ? [] : arr(v, where);
    a?.forEach((s, i) => text(s, `${where}[${i}]`, { required: true, max }));
  };
  const header = (o: Record<string, unknown>, where: string) => {
    text(o.badge, `${where}.badge`, { max: 80 });
    text(o.heading, `${where}.heading`, { required: true, max: 200 });
    text(o.intro, `${where}.intro`, { max: 1000 });
  };

  // Navigation
  const nav = obj(c.nav, "nav");
  if (nav) {
    links(nav.links, "nav.links");
    text(nav.ctaLabel, "nav.ctaLabel", { max: 60 });
    href(nav.ctaHref, "nav.ctaHref", false);
  }

  // Landing hero (first slide is what the homepage shows)
  const hero = obj(c.hero, "hero");
  if (hero) {
    const slides = arr(hero.slides, "hero.slides");
    if (slides && slides.length === 0) err("hero.slides", "needs at least one slide");
    slides?.forEach((sl, i) => {
      const w = `hero.slides[${i}]`;
      const o = obj(sl, w);
      if (!o) return;
      text(o.badge, `${w}.badge`, { max: 80 });
      text(o.heading, `${w}.heading`, { required: true, max: 200 });
      text(o.subheading, `${w}.subheading`, { max: 600 });
      media(o.mediaUrl, `${w}.mediaUrl`);
      media(o.poster, `${w}.poster`);
      for (const k of ["ctaPrimary", "ctaSecondary"]) {
        const cta = o[k];
        if (cta === undefined) continue;
        const co = obj(cta, `${w}.${k}`);
        if (co) {
          text(co.label, `${w}.${k}.label`, { required: true, max: 60 });
          href(co.href, `${w}.${k}.href`);
        }
      }
    });
  }

  // Contact details used across the site
  const contact = obj(c.contact, "contact");
  if (contact) {
    if (typeof contact.email !== "string" || !EMAIL.test(contact.email)) err("contact.email", "must be a valid email address");
    arr(contact.phones, "contact.phones")?.forEach((p, i) => {
      if (typeof p !== "string" || !PHONE.test(p.trim())) err(`contact.phones[${i}]`, "must be a phone number like +254 700 000 000");
    });
    if (contact.primary_phone !== undefined && contact.primary_phone !== "" &&
        (typeof contact.primary_phone !== "string" || !PHONE.test(contact.primary_phone.trim()))) {
      err("contact.primary_phone", "must be a phone number like +254 700 000 000");
    }
    if (contact.whatsapp !== undefined && (typeof contact.whatsapp !== "string" || !WHATSAPP.test(contact.whatsapp))) {
      err("contact.whatsapp", "must be digits only with country code, e.g. 254700000000");
    }
  }

  // Services
  const sp = obj(c.services_page, "services_page");
  if (sp) {
    text(sp.heading, "services_page.heading", { required: true, max: 200 });
    text(sp.lead, "services_page.lead", { max: 1000 });
    const seen = new Set<string>();
    arr(sp.items, "services_page.items")?.forEach((it, i) => {
      const w = `services_page.items[${i}]`;
      const o = obj(it, w);
      if (!o) return;
      if (typeof o.slug !== "string" || !SLUG.test(o.slug)) err(`${w}.slug`, "must use lowercase letters, numbers and hyphens");
      else if (seen.has(o.slug)) err(`${w}.slug`, `"${o.slug}" is used by another service`);
      else seen.add(o.slug);
      text(o.name, `${w}.name`, { required: true, max: 120 });
      text(o.summary, `${w}.summary`, { required: true, max: 600 });
      text(o.full_description, `${w}.full_description`, { max: 5000 });
      strings(o.technologies, `${w}.technologies`);
      strings(o.benefits, `${w}.benefits`);
      strings(o.case_examples, `${w}.case_examples`);
      strings(o.keywords, `${w}.keywords`, 80);
      text(o.seo_title, `${w}.seo_title`, { max: 120 });
      text(o.seo_description, `${w}.seo_description`, { max: 320 });
      flag(o.published, `${w}.published`);
    });
  }

  // About page and its company sections
  const about = obj(c.about, "about");
  if (about) {
    text(about.heading, "about.heading", { required: true, max: 200 });
    text(about.lead, "about.lead", { max: 1000 });
    arr(about.cards, "about.cards")?.forEach((card, i) => {
      const w = `about.cards[${i}]`;
      const o = obj(card, w);
      if (!o) return;
      text(o.title, `${w}.title`, { required: true, max: 120 });
      if (!ABOUT_CARD_TYPES.includes(o.type as (typeof ABOUT_CARD_TYPES)[number])) err(`${w}.type`, "must be paragraph, list or numbered-list");
      text(o.content, `${w}.content`, { max: 5000 });
      strings(o.items, `${w}.items`);
    });
  }

  if (c.stats !== undefined) {
    arr(c.stats, "stats")?.forEach((st, i) => {
      const o = obj(st, `stats[${i}]`);
      if (!o) return;
      if (typeof o.value !== "number" || !Number.isFinite(o.value)) err(`stats[${i}].value`, "must be a number");
      text(o.suffix, `stats[${i}].suffix`, { max: 10 });
      text(o.label, `stats[${i}].label`, { required: true, max: 60 });
    });
  }

  for (const key of ["deliver", "why", "industries", "stack", "testimonials"] as const) {
    if (c[key] === undefined) continue;
    const sec = obj(c[key], key);
    if (!sec) continue;
    header(sec, key);
    const listKey = key === "deliver" ? "cards" : "items";
    arr(sec[listKey], `${key}.${listKey}`)?.forEach((it, i) => {
      const w = `${key}.${listKey}[${i}]`;
      const o = obj(it, w);
      if (!o) return;
      if (key === "deliver") {
        text(o.title, `${w}.title`, { required: true, max: 120 });
        href(o.href, `${w}.href`, false);
      } else if (key === "testimonials") {
        text(o.quote, `${w}.quote`, { required: true, max: 1000 });
        text(o.name, `${w}.name`, { required: true, max: 120 });
        text(o.org, `${w}.org`, { max: 120 });
        text(o.initials, `${w}.initials`, { max: 4 });
        flag(o.published, `${w}.published`);
      } else if (key === "stack") {
        text(o.title, `${w}.title`, { required: true, max: 120 });
        strings(o.items, `${w}.items`, 80);
      } else if (key === "industries") {
        text(o.name, `${w}.name`, { required: true, max: 120 });
      } else {
        text(o.title, `${w}.title`, { required: true, max: 120 });
      }
    });
  }

  if (c.team !== undefined) {
    const team = obj(c.team, "team");
    if (team) {
      flag(team.enabled, "team.enabled");
      arr(team.members, "team.members")?.forEach((m, i) => {
        const o = obj(m, `team.members[${i}]`);
        if (!o) return;
        text(o.name, `team.members[${i}].name`, { required: true, max: 120 });
        text(o.role, `team.members[${i}].role`, { max: 120 });
        media(o.photo, `team.members[${i}].photo`);
        flag(o.published, `team.members[${i}].published`);
      });
    }
  }

  if (c.footer !== undefined) {
    const f = obj(c.footer, "footer");
    if (f) {
      text(f.tagline, "footer.tagline", { max: 600 });
      text(f.copyright, "footer.copyright", { max: 200 });
      links(f.company_links, "footer.company_links");
      links(f.service_links, "footer.service_links");
    }
  }

  if (c.contact_page !== undefined) {
    const p = obj(c.contact_page, "contact_page");
    if (p) {
      text(p.heading, "contact_page.heading", { required: true, max: 200 });
      text(p.lead, "contact_page.lead", { max: 1000 });
      strings(p.next_steps, "contact_page.next_steps");
      arr(p.response_times, "contact_page.response_times")?.forEach((r, i) => {
        const o = obj(r, `contact_page.response_times[${i}]`);
        if (!o) return;
        text(o.label, `contact_page.response_times[${i}].label`, { required: true, max: 80 });
        text(o.value, `contact_page.response_times[${i}].value`, { required: true, max: 200 });
      });
      text(p.response_note, "contact_page.response_note", { max: 500 });
    }
  }

  if (c.book_page !== undefined) {
    const p = obj(c.book_page, "book_page");
    if (p) {
      text(p.heading, "book_page.heading", { required: true, max: 200 });
      text(p.lead, "book_page.lead", { max: 1000 });
      strings(p.prepare, "book_page.prepare");
      text(p.note, "book_page.note", { max: 500 });
    }
  }

  if (c.seo !== undefined) {
    const seo = obj(c.seo, "seo");
    if (seo) {
      for (const key of SEO_PAGES) {
        if (seo[key] === undefined) continue;
        const o = obj(seo[key], `seo.${key}`);
        if (!o) continue;
        text(o.title, `seo.${key}.title`, { required: true, max: 120 });
        text(o.description, `seo.${key}.description`, { required: true, max: 320 });
        if (o.image !== undefined && o.image !== "" &&
            (typeof o.image !== "string" || !/^(?:\/(?!\/)\S*|https:\/\/\S+)$/.test(o.image))) {
          err(`seo.${key}.image`, "must be a /path or https:// URL (not an inline upload)");
        }
      }
    }
  }

  return errors;
}
