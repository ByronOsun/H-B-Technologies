"use client";

/**
 * Admin modules for content that is edited as a form rather than in place.
 * Each one states which public pages it changes.
 */

import type { HeroSlide } from "@/components/HeroSection";
import type { PageSeo, ServicePageItem, SiteContent } from "@/lib/content";
import type { SeoPageKey } from "@/lib/content-schema";
import { services as builtinServices } from "@/content/services";
import { AppearsOn, Field, LinkList, Panel, SearchPreview, StringList } from "./FormControls";
import f from "./forms.module.css";
import { Icon } from "@/components/Icon";

type Mutate = (fn: (c: SiteContent) => SiteContent) => void;
interface ModuleProps {
  c: SiteContent;
  mutate: Mutate;
}

/* ── Home (landing page) ─────────────────────────────────────────────── */

/** Same split the landing page uses to colour the closing words red. */
function splitHeadline(heading: string): [string, string] {
  const words = heading.trim().split(/\s+/);
  const accentCount = words.length > 5 ? 3 : 1;
  return [words.slice(0, -accentCount).join(" "), words.slice(-accentCount).join(" ")];
}

export function HomeModule({ c, mutate }: ModuleProps) {
  const slide = c.hero.slides[0];
  const patch = (p: Partial<HeroSlide>) =>
    mutate((x) => {
      const slides = [...x.hero.slides];
      slides[0] = { ...slides[0], ...p };
      return { ...x, hero: { ...x.hero, slides } };
    });
  const [lead, accent] = splitHeadline(slide?.heading ?? "");
  const phone = c.contact.primary_phone || c.contact.phones[0] || "";

  return (
    <div className={f.wrap}>
      <header className={f.pageHead}>
        <h1>Home page</h1>
        <p>The single-screen landing page visitors see first.</p>
        <AppearsOn paths={[{ label: "Home", href: "/" }]} />
      </header>

      <div className={f.landingPreview} aria-label="Landing page preview">
        <span className={f.previewTag}>Preview</span>
        <div className={f.previewContact}>
          <span>{c.contact.email}</span>
          {phone && <span>{phone}</span>}
          <span>WhatsApp</span>
        </div>
        {slide?.badge && <p className={f.previewEyebrow}>{slide.badge}</p>}
        <h2 className={f.previewHeadline}>
          {lead && <>{lead} </>}
          <span className={f.previewAccent}>{accent}</span>
        </h2>
        {slide?.subheading && <p className={f.previewSub}>{slide.subheading}</p>}
        {slide?.ctaPrimary?.label && (
          <span className={`btn btnPrimary ${f.previewCta}`}>{slide.ctaPrimary.label} <Icon name="arrow-right" /></span>
        )}
      </div>

      <Panel title="Headline and introduction">
        <Field label="Eyebrow text" value={slide?.badge ?? ""} onChange={(v) => patch({ badge: v })} maxLength={80} help="Small line above the headline. Leave empty to hide it." />
        <Field
          label="Headline"
          required
          value={slide?.heading ?? ""}
          onChange={(v) => patch({ heading: v })}
          maxLength={200}
          recommended={70}
          help="The last word (or last three words for longer headlines) is shown in red."
        />
        <Field label="Supporting text" multiline value={slide?.subheading ?? ""} onChange={(v) => patch({ subheading: v })} maxLength={600} recommended={180} />
        <div className={f.grid2}>
          <Field
            label="Button label"
            required
            value={slide?.ctaPrimary?.label ?? ""}
            onChange={(v) => patch({ ctaPrimary: { href: slide?.ctaPrimary?.href ?? "/book-consultation", label: v } })}
            maxLength={60}
          />
          <Field
            label="Button link"
            required
            value={slide?.ctaPrimary?.href ?? ""}
            onChange={(v) => patch({ ctaPrimary: { label: slide?.ctaPrimary?.label ?? "", href: v.trim() } })}
            placeholder="/book-consultation"
            help="A page on this site (/contact) or a full https:// address."
          />
        </div>
      </Panel>

      <p className={f.note}>
        The links under “Explore VIZIA” are the main navigation, and the email and phone in the top bar are the
        contact details. Both are edited under <strong>Site settings</strong>.
      </p>
    </div>
  );
}

/* ── Site settings: navigation, contact details, footer ──────────────── */

export function SiteModule({ c, mutate }: ModuleProps) {
  const contact = (p: Partial<SiteContent["contact"]>) => mutate((x) => ({ ...x, contact: { ...x.contact, ...p } }));
  const nav = (p: Partial<SiteContent["nav"]>) => mutate((x) => ({ ...x, nav: { ...x.nav, ...p } }));
  const footer = (p: Partial<SiteContent["footer"]>) => mutate((x) => ({ ...x, footer: { ...x.footer, ...p } }));

  return (
    <div className={f.wrap}>
      <header className={f.pageHead}>
        <h1>Site settings</h1>
        <p>Navigation, contact details and footer shared by every page.</p>
      </header>

      <Panel
        title="Main navigation"
        description={<>Shown in the header of every page and as the “Explore VIZIA” list on the home page.</>}
      >
        <AppearsOn paths={[{ label: "Home", href: "/" }, { label: "Header on all pages", href: "/about" }]} />
        <LinkList label="Navigation links" items={c.nav.links} onChange={(links) => nav({ links })} />
        <div className={f.grid2}>
          <Field label="Highlighted button label" value={c.nav.ctaLabel} onChange={(v) => nav({ ctaLabel: v })} maxLength={60} />
          <Field label="Highlighted button link" value={c.nav.ctaHref} onChange={(v) => nav({ ctaHref: v.trim() })} placeholder="/book-consultation" />
        </div>
      </Panel>

      <Panel title="Contact details" description="Used on the home page, the Contact page, the footer and the WhatsApp buttons.">
        <AppearsOn paths={[{ label: "Home", href: "/" }, { label: "Contact", href: "/contact" }, { label: "Footer", href: "/about" }]} />
        <div className={f.grid2}>
          <Field label="Email address" type="email" required value={c.contact.email} onChange={(v) => contact({ email: v.trim() })} />
          <Field
            label="Main phone (home page)"
            type="tel"
            value={c.contact.primary_phone}
            onChange={(v) => contact({ primary_phone: v })}
            placeholder="+254 700 000 000"
            help="Shown in the home page top bar. Leave empty to use the first number below."
          />
        </div>
        <StringList
          label="Phone numbers (Contact page and footer)"
          items={c.contact.phones}
          onChange={(phones) => contact({ phones })}
          addLabel="Add phone"
          placeholder="+254 700 000 000"
        />
        <Field
          label="WhatsApp number"
          type="tel"
          value={c.contact.whatsapp}
          onChange={(v) => contact({ whatsapp: v.replace(/\D/g, "") })}
          placeholder="254700000000"
          help="Digits only, starting with the country code (254…). Used by every WhatsApp button."
        />
      </Panel>

      <Panel title="Footer" description="Shown at the bottom of every page except the home page.">
        <AppearsOn paths={[{ label: "Footer", href: "/about" }]} />
        <Field label="Company description" multiline value={c.footer.tagline} onChange={(v) => footer({ tagline: v })} maxLength={600} />
        <Field label="Copyright text" value={c.footer.copyright} onChange={(v) => footer({ copyright: v })} maxLength={200} help="The current year is added automatically before this text." />
        <LinkList label="Company links" items={c.footer.company_links} onChange={(company_links) => footer({ company_links })} />
        <LinkList label="Service links" items={c.footer.service_links} onChange={(service_links) => footer({ service_links })} />
      </Panel>
    </div>
  );
}

/* ── Contact and Book consultation page text ─────────────────────────── */

export function ContactPageModule({ c, mutate }: ModuleProps) {
  const p = c.contact_page;
  const set = (patch: Partial<SiteContent["contact_page"]>) => mutate((x) => ({ ...x, contact_page: { ...x.contact_page, ...patch } }));
  return (
    <div className={f.wrap}>
      <header className={f.pageHead}>
        <h1>Contact page</h1>
        <p>Text around the contact form. Email, phone and WhatsApp are under Site settings.</p>
        <AppearsOn paths={[{ label: "Contact", href: "/contact" }]} />
      </header>
      <Panel title="Introduction">
        <Field label="Page heading" required value={p.heading} onChange={(v) => set({ heading: v })} maxLength={200} />
        <Field label="Introduction" multiline value={p.lead} onChange={(v) => set({ lead: v })} maxLength={1000} />
      </Panel>
      <Panel title="What happens next">
        <StringList label="Steps" items={p.next_steps} onChange={(next_steps) => set({ next_steps })} addLabel="Add step" />
      </Panel>
      <Panel title="Response times">
        <ol className={f.rows}>
          {p.response_times.map((r, i) => (
            <li key={i} className={`${f.row} ${f.linkRow}`}>
              <input className={f.input} aria-label={`Response time ${i + 1} label`} value={r.label} placeholder="Email inquiries"
                onChange={(e) => set({ response_times: p.response_times.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
              <input className={f.input} aria-label={`Response time ${i + 1} value`} value={r.value} placeholder="24–48 hours"
                onChange={(e) => set({ response_times: p.response_times.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
              <button type="button" className={`${f.iconBtn} ${f.iconRemove}`} aria-label={`Remove response time ${i + 1}`}
                onClick={() => { if (window.confirm(`Remove "${r.label}"?`)) set({ response_times: p.response_times.filter((_, j) => j !== i) }); }}><Icon name="x" /></button>
            </li>
          ))}
        </ol>
        <button type="button" className={f.addBtn} onClick={() => set({ response_times: [...p.response_times, { label: "", value: "" }] })}>+ Add response time</button>
        <Field label="Note below the list" multiline value={p.response_note} onChange={(v) => set({ response_note: v })} maxLength={500} />
      </Panel>
    </div>
  );
}

export function BookPageModule({ c, mutate }: ModuleProps) {
  const p = c.book_page;
  const set = (patch: Partial<SiteContent["book_page"]>) => mutate((x) => ({ ...x, book_page: { ...x.book_page, ...patch } }));
  return (
    <div className={f.wrap}>
      <header className={f.pageHead}>
        <h1>Book consultation page</h1>
        <p>Text around the consultation request form.</p>
        <AppearsOn paths={[{ label: "Book consultation", href: "/book-consultation" }]} />
      </header>
      <Panel title="Introduction">
        <Field label="Page heading" required value={p.heading} onChange={(v) => set({ heading: v })} maxLength={200} />
        <Field label="Introduction" multiline value={p.lead} onChange={(v) => set({ lead: v })} maxLength={1000} />
      </Panel>
      <Panel title="What to prepare">
        <StringList label="Checklist" items={p.prepare} onChange={(prepare) => set({ prepare })} />
        <Field label="Note below the list" multiline value={p.note} onChange={(v) => set({ note: v })} maxLength={500} />
      </Panel>
    </div>
  );
}

/* ── SEO ─────────────────────────────────────────────────────────────── */

const SEO_PAGE_INFO: { key: SeoPageKey; label: string; path: string }[] = [
  { key: "home", label: "Home", path: "/" },
  { key: "services", label: "Services", path: "/services" },
  { key: "about", label: "About", path: "/about" },
  { key: "contact", label: "Contact", path: "/contact" },
  { key: "book_consultation", label: "Book consultation", path: "/book-consultation" },
];

export function SeoModule({ c, mutate }: ModuleProps) {
  const set = (key: SeoPageKey, patch: Partial<PageSeo>) =>
    mutate((x) => ({ ...x, seo: { ...x.seo, [key]: { ...x.seo[key], ...patch } } }));
  return (
    <div className={f.wrap}>
      <header className={f.pageHead}>
        <h1>SEO and sharing</h1>
        <p>
          Titles and descriptions used by search engines and when links are shared. Each service has its own SEO fields
          on its detail page under Services.
        </p>
      </header>
      {SEO_PAGE_INFO.map(({ key, label, path }) => {
        const seo = c.seo[key] ?? { title: "", description: "" };
        return (
          <Panel key={key} title={label}>
            <AppearsOn paths={[{ label, href: path }]} />
            <SearchPreview title={seo.title} description={seo.description} path={path} />
            <Field label="Page title" required value={seo.title} onChange={(v) => set(key, { title: v })} maxLength={120} recommended={60} />
            <Field label="Meta description" required multiline value={seo.description} onChange={(v) => set(key, { description: v })} maxLength={320} recommended={160} />
            <Field
              label="Sharing image (optional)"
              type="url"
              value={seo.image ?? ""}
              onChange={(v) => set(key, { image: v.trim() })}
              placeholder="https://…/image.jpg"
              help="1200×630 image shown when the page is shared. Leave empty to use the generated VIZIA card."
            />
          </Panel>
        );
      })}
    </div>
  );
}

/* ── Services: SEO for one service, and built-in pages to bring in ───── */

export function ServiceSeoPanel({ svc, patch }: { svc: ServicePageItem; patch: (p: Partial<ServicePageItem>) => void }) {
  return (
    <Panel title="SEO for this service" description="Leave empty to use the service name and summary.">
      <SearchPreview title={svc.seo_title || `${svc.name} Services`} description={svc.seo_description || svc.summary} path={`/services/${svc.slug}`} />
      <Field label="Page title" value={svc.seo_title ?? ""} onChange={(v) => patch({ seo_title: v })} maxLength={120} recommended={60} />
      <Field label="Meta description" multiline value={svc.seo_description ?? ""} onChange={(v) => patch({ seo_description: v })} maxLength={320} recommended={160} />
      <StringList label="Keywords" items={svc.keywords ?? []} onChange={(keywords) => patch({ keywords })} addLabel="Add keyword" />
    </Panel>
  );
}

/**
 * Service pages that still come from the built-in code (not the editor).
 * Bringing one in copies its text into the editor so it can be managed here.
 */
export function BuiltinServicesPanel({ c, mutate }: ModuleProps) {
  const managed = new Set(c.services_page.items.map((s) => s.slug));
  const unmanaged = builtinServices.filter((s) => !managed.has(s.slug));
  if (!unmanaged.length) return null;

  const bringIn = (slug: string) => {
    const b = builtinServices.find((s) => s.slug === slug);
    if (!b) return;
    if (!window.confirm(`Manage "${b.name}" in the editor? It will be added to the Services page list when you save. You can hide it with the Published switch.`)) return;
    mutate((x) => ({
      ...x,
      services_page: {
        ...x.services_page,
        items: [
          ...x.services_page.items,
          {
            slug: b.slug,
            name: b.name,
            summary: b.summary,
            full_description: [b.summary, ...b.solution].join("\n\n"),
            technologies: [...b.technologies],
            benefits: [...b.benefits],
            case_examples: [...b.problem],
            keywords: [...b.keywords],
            published: true,
          },
        ],
      },
    }));
  };

  return (
    <Panel
      title="Older service pages not yet in the editor"
      description="These pages are still served from the site's built-in text and are not on the Services list. Bring one in to edit it here."
    >
      <ul className={f.importList}>
        {unmanaged.map((s) => (
          <li key={s.slug} className={f.importRow}>
            <span>
              <strong>{s.name}</strong>{" "}
              <a href={`/services/${s.slug}`} target="_blank" rel="noreferrer">/services/{s.slug} <Icon name="external" /></a>
            </span>
            <button type="button" className={f.addBtn} onClick={() => bringIn(s.slug)}>Manage in editor</button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
