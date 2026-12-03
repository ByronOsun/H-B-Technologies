"use client";

import { useState, useCallback, useEffect } from "react";
import type {
  SiteContent,
  AboutCard,
  DeliverCard,
  WhyItem,
  IndustryItem,
  StackCategory,
  TestimonialItem,
  TeamMember,
} from "@/lib/content";

type AdminPage = "home" | "about" | "services" | "service-detail" | "contact" | "book" | "site" | "seo";
import { EditableText, SectionShell, moveItem } from "./EditorComponents";
import { HomeModule, SiteModule, ContactPageModule, BookPageModule, SeoModule, ServiceSeoPanel, BuiltinServicesPanel } from "./modules";
import { isPublished } from "@/lib/content-schema";
import { AppearsOn } from "./FormControls";
import SupabaseUploader from "@/components/SupabaseUploader";
import pageStyles from "../page.module.css";
import s from "./admin.module.css";

/* ─── Modules ───────────────────────────────────────────────────── */

const MODULES: { id: AdminPage; label: string; hint: string }[] = [
  { id: "home", label: "Home", hint: "Landing page headline and button" },
  { id: "about", label: "About", hint: "About page and company sections" },
  { id: "services", label: "Services", hint: "Service list and detail pages" },
  { id: "contact", label: "Contact", hint: "Contact page text" },
  { id: "book", label: "Book consultation", hint: "Booking page text" },
  { id: "site", label: "Site settings", hint: "Navigation, contact details, footer" },
  { id: "seo", label: "SEO", hint: "Page titles and descriptions" },
];

/* ─── Component ─────────────────────────────────────────────────── */

export default function AdminPage() {
  const [pw, setPw] = useState("");
  const [authed, setAuthed] = useState(false);
  const [content, setContent] = useState<SiteContent | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "ok" | "error">("idle");
  const [saveMsg, setSaveMsg] = useState("");
  const [saveDetails, setSaveDetails] = useState<string[]>([]);
  /** Version of the stored content this editor loaded (detects concurrent saves). */
  const [version, setVersion] = useState("");
  const [activePage, setActivePage] = useState<AdminPage>("home");
  const [selectedServiceSlug, setSelectedServiceSlug] = useState<string | null>(null);

  /* Hide site chrome while in visual editor */
  useEffect(() => {
    if (!authed) return;
    const style = document.createElement("style");
    style.id = "vizia-admin-overrides";
    style.textContent = `
      header { display: none !important; }
      footer { display: none !important; }
      [class*="floatingBtn"] { display: none !important; }
      [class*="scrollProgress"] { display: none !important; }
    `;
    document.head.appendChild(style);
    return () => {
      document.getElementById("vizia-admin-overrides")?.remove();
    };
  }, [authed]);

  /* Auto-clear status messages */
  useEffect(() => {
    if (saveState === "ok") {
      const t = setTimeout(() => {
        setSaveState("idle");
        setSaveMsg("");
      }, 6000);
      return () => clearTimeout(t);
    }
  }, [saveState]);

  /* Warn before leaving with unsaved changes */
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /* ── Core updater ── */
  const mutate = useCallback((fn: (c: SiteContent) => SiteContent) => {
    setContent(prev => (prev ? fn(prev) : prev));
    setDirty(true);
  }, []);

  /* Patch any top-level object section */
  const ps = (k: keyof SiteContent, patch: object) =>
    mutate(c => ({ ...c, [k]: { ...(c[k] as object), ...patch } }));

  /* ── Section array patch helpers ── */
  const patchDeliverCard = (i: number, patch: Partial<DeliverCard>) =>
    mutate(c => {
      const cards = [...c.deliver.cards];
      cards[i] = { ...cards[i], ...patch };
      return { ...c, deliver: { ...c.deliver, cards } };
    });

  const patchWhyItem = (i: number, patch: Partial<WhyItem>) =>
    mutate(c => {
      const items = [...c.why.items];
      items[i] = { ...items[i], ...patch };
      return { ...c, why: { ...c.why, items } };
    });

  const patchIndustryItem = (i: number, patch: Partial<IndustryItem>) =>
    mutate(c => {
      const items = [...c.industries.items];
      items[i] = { ...items[i], ...patch };
      return { ...c, industries: { ...c.industries, items } };
    });

  const patchStackCat = (i: number, patch: Partial<StackCategory>) =>
    mutate(c => {
      const items = [...c.stack.items];
      items[i] = { ...items[i], ...patch };
      return { ...c, stack: { ...c.stack, items } };
    });

  const patchTestimonial = (i: number, patch: Partial<TestimonialItem>) =>
    mutate(c => {
      const items = [...c.testimonials.items];
      items[i] = { ...items[i], ...patch };
      return { ...c, testimonials: { ...c.testimonials, items } };
    });

  const patchTeamMember = (i: number, patch: Partial<TeamMember>) =>
    mutate(c => {
      const members = [...c.team.members];
      members[i] = { ...members[i], ...patch };
      return { ...c, team: { ...c.team, members } };
    });

  /* ── Generic list helpers (reorder, publish) for a list inside a section ── */
  type ListKey = "deliver.cards" | "why.items" | "industries.items" | "stack.items" | "testimonials.items" | "team.members" | "about.cards" | "services_page.items";
  const getList = (x: SiteContent, key: ListKey): unknown[] => {
    const [sec, field] = key.split(".") as [keyof SiteContent, string];
    return ((x[sec] as unknown as Record<string, unknown[]>)[field]) ?? [];
  };
  const setList = (x: SiteContent, key: ListKey, list: unknown[]): SiteContent => {
    const [sec, field] = key.split(".") as [keyof SiteContent, string];
    return { ...x, [sec]: { ...(x[sec] as object), [field]: list } };
  };
  const move = (key: ListKey, i: number, dir: -1 | 1) =>
    mutate(x => setList(x, key, moveItem(getList(x, key), i, dir)));
  const togglePublished = (key: ListKey, i: number) =>
    mutate(x => setList(x, key, getList(x, key).map((it, j) => {
      if (j !== i) return it;
      const item = it as { published?: boolean };
      return { ...item, published: !isPublished(item) };
    })));
  /** Reorder/publish props for the i-th item of a list of length n. */
  const itemTools = (key: ListKey, i: number, n: number, publishable = false) => ({
    onMoveUp: i > 0 ? () => move(key, i, -1) : undefined,
    onMoveDown: i < n - 1 ? () => move(key, i, 1) : undefined,
    ...(publishable ? {
      published: isPublished(getList(content!, key)[i] as { published?: boolean }),
      onTogglePublished: () => togglePublished(key, i),
    } : {}),
  });

  /* ── Load (login and reload) ── */
  const loadContent = async (password: string): Promise<string | null> => {
    const res = await fetch("/api/site-content", {
      headers: { "x-admin-password": password },
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) return "Incorrect password. Try again.";
      return data.message ?? "The editor could not be opened. Please try again.";
    }
    setContent(data as SiteContent);
    setVersion(res.headers.get("x-content-version") ?? "");
    setDirty(false);
    return null;
  };

  const reload = async () => {
    if (dirty && !window.confirm("Discard your unsaved changes and reload the saved content?")) return;
    setSaveState("saving");
    setSaveDetails([]);
    try {
      const problem = await loadContent(pw);
      setSaveState(problem ? "error" : "ok");
      setSaveMsg(problem ?? "Reloaded the latest saved content.");
    } catch {
      setSaveState("error");
      setSaveMsg("Network error while reloading.");
    }
  };

  /* ── Login ── */
  const login = async () => {
    setSaveState("saving");
    setSaveMsg("");
    try {
      const problem = await loadContent(pw);
      if (problem) {
        setSaveState("error");
        setSaveMsg(problem);
        return;
      }
      setAuthed(true);
      setSaveState("idle");
    } catch {
      setSaveState("error");
      setSaveMsg("Network error. Check your connection and try again.");
    }
  };

  /* ── Save ── */
  const save = async () => {
    if (!content) return;
    setSaveState("saving");
    setSaveMsg("");
    setSaveDetails([]);
    try {
      const res = await fetch("/api/site-content", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": pw,
          "x-content-version": version,
        },
        body: JSON.stringify(content),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSaveState("error");
        setSaveMsg(
          res.status === 401 ? "Your session is no longer valid. Reload the page and sign in again." :
          data.error ?? `Save failed (error ${res.status}). Nothing was changed.`
        );
        setSaveDetails(Array.isArray(data.details) ? data.details : []);
      } else {
        setVersion(res.headers.get("x-content-version") ?? data.version ?? "");
        setSaveState("ok");
        setSaveMsg(data.source === "file"
          ? "✓ Saved to the local content file. Refresh the site to see it."
          : "✓ Saved. The website now shows these changes.");
        setDirty(false);
      }
    } catch {
      setSaveState("error");
      setSaveMsg("Network error during save. Your changes are still here; try again.");
    }
  };

  /* ══ Login screen  /* ══ Login screen ══════════════════════════════════════════════ */
  if (!authed) {
    return (
      <div className={s.loginWrap}>
        <div className={s.loginCard}>
          <div className={s.loginLogo}>
            <span className={s.logoV}>V</span>IZIA
          </div>
          <h1 className={s.loginTitle} id="admin-login-title">Visual Editor</h1>
          <p className={s.loginSub} id="admin-login-desc">
            Sign in to edit your site content directly — no coding required.
          </p>
          <div className={s.loginField}>
            <label htmlFor="pw" className={s.loginLabel}>Admin password</label>
            <input
              id="pw"
              type="password"
              value={pw}
              onChange={e => setPw(e.target.value)}
              onKeyDown={e => e.key === "Enter" && login()}
              className={s.loginInput}
              placeholder="Enter password"
              autoFocus
              aria-describedby="admin-login-desc"
            />
          </div>
          <button
            className={s.loginBtn}
            onClick={login}
            disabled={saveState === "saving"}
          >
            {saveState === "saving" ? "Signing in…" : "Sign In →"}
          </button>
          {saveState === "error" && <p className={s.error}>{saveMsg}</p>}
          <p className={s.loginHint} style={{ display: "none" }}>
            Default: <code>vizia-admin</code> · Set <code>ADMIN_PASSWORD</code> env var to change.
          </p>
        </div>
      </div>
    );
  }

  /* ── Convenience aliases ── */
  const c = content!;

  /* ══ Visual editor ═════════════════════════════════════════════ */
  return (
    <div className={s.adminWrap}>

      {/* ── Admin bar ── */}
      <div className={s.adminBar}>
        <div className={s.adminBarInner}>
          <span className={s.adminLogo}>
            <span className={s.logoV}>V</span>IZIA Admin
            {activePage !== "home" && (
              <span className={s.adminPageCrumb}>
                {activePage === "service-detail"
                  ? `› Services › ${c.services_page.items.find(s => s.slug === selectedServiceSlug)?.name ?? selectedServiceSlug}`
                  : `› ${MODULES.find(m => m.id === activePage)?.label ?? activePage}`}
              </span>
            )}
          </span>
          {dirty && <span className={s.unsaved}>● Unsaved changes</span>}
          <div className={s.adminBarActions}>
            <button type="button" onClick={reload} disabled={saveState === "saving"} className={s.previewBtn}>
              {dirty ? "Discard changes" : "Reload"}
            </button>
            <a href="/" target="_blank" rel="noreferrer" className={`${s.previewBtn} ${s.hideNarrow}`}>
              View site ↗
            </a>
            <button onClick={save} disabled={saveState === "saving"} className={s.saveBtn}>
              {saveState === "saving" ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>
        {saveMsg && (
          <div className={`${s.statusBar} ${saveState === "error" ? s.statusError : s.statusOk}`}>
            <span role="status">{saveMsg}</span>
            {saveDetails.length > 0 && (
              <ul className={s.statusDetails}>
                {saveDetails.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* ── Site canvas ── */}
      <div className={s.adminCanvas}>

        <nav className={s.moduleTabs} aria-label="Content sections">
          {MODULES.map(m => {
            const active = activePage === m.id || (m.id === "services" && activePage === "service-detail");
            return (
              <button
                key={m.id}
                type="button"
                className={`${s.moduleTab} ${active ? s.moduleTabActive : ""}`}
                aria-current={active ? "page" : undefined}
                title={m.hint}
                onClick={() => { setActivePage(m.id); setSelectedServiceSlug(null); window.scrollTo({ top: 0 }); }}
              >
                {m.label}
              </button>
            );
          })}
        </nav>

        {activePage === "home" && <HomeModule c={c} mutate={mutate} />}


        {/* ══ SERVICES PAGE EDITOR ══════════════════════════════ */}
        {activePage === "services" && (
          <div className="section">
            <div className="container">
              <span className="pill">Services page</span>
              <AppearsOn paths={[{ label: "Services", href: "/services" }]} />
              <EditableText
                value={c.services_page.heading}
                onChange={v => ps("services_page", { heading: v })}
                tag="h1"
                className={pageStyles.sectionHeading}
              />
              <EditableText
                value={c.services_page.lead}
                onChange={v => ps("services_page", { lead: v })}
                tag="p"
                className={`muted ${pageStyles.sectionIntro}`}
                multiline
              />
              <SectionShell
                label="Service cards"
                onAdd={() =>
                  mutate(c => ({
                    ...c,
                    services_page: {
                      ...c.services_page,
                      items: [
                        ...c.services_page.items,
                        { slug: `new-service-${Date.now()}`, name: "New Service", summary: "Describe this service.", full_description: "Full description of this service.", technologies: [], benefits: [], case_examples: [] },
                      ],
                    },
                  }))
                }
                addLabel="Add service"
              >
                <div className={pageStyles.grid3} style={{ marginTop: "var(--space-5)" }}>
                  {c.services_page.items.map((svc, i) => (
                    <SectionShell
                      key={i}
                      {...itemTools("services_page.items", i, c.services_page.items.length, true)}
                      label={`Service ${i + 1}`}
                      onRemove={() =>
                        mutate(c => ({
                          ...c,
                          services_page: {
                            ...c.services_page,
                            items: c.services_page.items.filter((_, idx) => idx !== i),
                          },
                        }))
                      }
                    >
                      <article className={`card ${pageStyles.deliverCard}`}>
                        <EditableText
                          value={svc.name}
                          onChange={v => mutate(c => {
                            const items = [...c.services_page.items];
                            items[i] = { ...items[i], name: v };
                            return { ...c, services_page: { ...c.services_page, items } };
                          })}
                          tag="h2"
                          className={pageStyles.cardTitle}
                        />
                        <EditableText
                          value={svc.summary}
                          onChange={v => mutate(c => {
                            const items = [...c.services_page.items];
                            items[i] = { ...items[i], summary: v };
                            return { ...c, services_page: { ...c.services_page, items } };
                          })}
                          tag="p"
                          className={`muted ${pageStyles.cardDesc}`}
                          multiline
                        />
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: "var(--space-2)" }}>
                          <span style={{ fontSize: 12, color: "var(--color-subtle)" }}>Slug:</span>
                          <input
                            className={s.navInput}
                            value={svc.slug}
                            onChange={e => mutate(c => {
                              const items = [...c.services_page.items];
                              items[i] = { ...items[i], slug: e.target.value };
                              return { ...c, services_page: { ...c.services_page, items } };
                            })}
                            style={{ fontSize: 12, padding: "3px 8px" }}
                            placeholder="url-slug"
                          />
                        </div>
                        <button
                          className={s.viewDetailBtn}
                          onClick={() => { setSelectedServiceSlug(svc.slug); setActivePage("service-detail"); }}
                        >
                          Edit detail page →
                        </button>
                      </article>
                    </SectionShell>
                  ))}
                </div>
              </SectionShell>
              <p className="muted" style={{ fontSize: 13, marginTop: "var(--space-3)" }}>
                Hidden services stay saved but are removed from the Services page, the sitemap and their own URL.
                Changing a slug changes the service&apos;s web address.
              </p>
              <div style={{ marginTop: "var(--space-5)" }}>
                <BuiltinServicesPanel c={c} mutate={mutate} />
              </div>
            </div>
          </div>
        )}

        {/* ══ SERVICE DETAIL EDITOR ════════════════════════════ */}
        {activePage === "service-detail" && (() => {
          const svcIdx = c.services_page.items.findIndex(s => s.slug === selectedServiceSlug);
          const svc = c.services_page.items[svcIdx];
          if (!svc) return <div className="section"><div className="container"><p className="muted">Service not found.</p></div></div>;
          const patchSvc = (patch: Partial<typeof svc>) =>
            mutate(c => {
              const items = [...c.services_page.items];
              items[svcIdx] = { ...items[svcIdx], ...patch };
              return { ...c, services_page: { ...c.services_page, items } };
            });
          const patchSvcList = (field: "technologies" | "benefits" | "case_examples", idx: number, val: string) =>
            mutate(c => {
              const items = [...c.services_page.items];
              const arr = [...(items[svcIdx][field] as string[])];
              arr[idx] = val;
              items[svcIdx] = { ...items[svcIdx], [field]: arr };
              return { ...c, services_page: { ...c.services_page, items } };
            });
          const addSvcListItem = (field: "technologies" | "benefits" | "case_examples") =>
            mutate(c => {
              const items = [...c.services_page.items];
              items[svcIdx] = { ...items[svcIdx], [field]: [...(items[svcIdx][field] as string[]), "New item"] };
              return { ...c, services_page: { ...c.services_page, items } };
            });
          const removeSvcListItem = (field: "technologies" | "benefits" | "case_examples", idx: number) =>
            mutate(c => {
              const items = [...c.services_page.items];
              items[svcIdx] = { ...items[svcIdx], [field]: (items[svcIdx][field] as string[]).filter((_, j) => j !== idx) };
              return { ...c, services_page: { ...c.services_page, items } };
            });

          return (
            <div className="section">
              <div className="container">
                <button className={s.backBtn} onClick={() => setActivePage("services")}>← Back to Services</button>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <span className="pill">{svc.name}</span>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14 }}>
                    <input
                      type="checkbox"
                      checked={isPublished(svc)}
                      onChange={e => patchSvc({ published: e.target.checked })}
                    />
                    {isPublished(svc) ? "Published on the website" : "Hidden from the website"}
                  </label>
                  <a href={`/services/${svc.slug}`} target="_blank" rel="noreferrer" style={{ fontSize: 13 }}>View live page ↗</a>
                </div>
                <EditableText value={svc.name} onChange={v => patchSvc({ name: v })} tag="h1" className={pageStyles.sectionHeading} />
                <EditableText value={svc.summary} onChange={v => patchSvc({ summary: v })} tag="p" className={`muted ${pageStyles.sectionIntro}`} multiline />

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: "var(--space-5)", marginTop: "var(--space-5)" }}>
                  {/* Overview */}
                  <article className={`card ${pageStyles.pad3 ?? ""}`} style={{ padding: "var(--space-5)" }}>
                    <h2 style={{ marginBottom: "var(--space-3)" }}>Overview</h2>
                    <EditableText value={svc.full_description} onChange={v => patchSvc({ full_description: v })} tag="p" className="muted" multiline />
                  </article>

                  {/* Technologies */}
                  <article className={`card`} style={{ padding: "var(--space-5)" }}>
                    <h2 style={{ marginBottom: "var(--space-3)" }}>Technologies used</h2>
                    <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}>
                      {svc.technologies.map((t, ti) => (
                        <li key={ti} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <EditableText value={t} onChange={v => patchSvcList("technologies", ti, v)} tag="span" className="muted" />
                          <button className={s.inlineRemoveBtn} onClick={() => removeSvcListItem("technologies", ti)}>×</button>
                        </li>
                      ))}
                    </ul>
                    <button className={s.inlineAddBtn} onClick={() => addSvcListItem("technologies")}>+ Add technology</button>
                  </article>

                  {/* Benefits */}
                  <article className={`card`} style={{ padding: "var(--space-5)" }}>
                    <h2 style={{ marginBottom: "var(--space-3)" }}>Benefits</h2>
                    <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}>
                      {svc.benefits.map((b, bi) => (
                        <li key={bi} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <EditableText value={b} onChange={v => patchSvcList("benefits", bi, v)} tag="span" className="muted" />
                          <button className={s.inlineRemoveBtn} onClick={() => removeSvcListItem("benefits", bi)}>×</button>
                        </li>
                      ))}
                    </ul>
                    <button className={s.inlineAddBtn} onClick={() => addSvcListItem("benefits")}>+ Add benefit</button>
                  </article>

                  {/* Case examples */}
                  <article className={`card`} style={{ padding: "var(--space-5)" }}>
                    <h2 style={{ marginBottom: "var(--space-3)" }}>Case examples</h2>
                    <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}>
                      {svc.case_examples.map((ex, ei) => (
                        <li key={ei} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <EditableText value={ex} onChange={v => patchSvcList("case_examples", ei, v)} tag="span" className="muted" />
                          <button className={s.inlineRemoveBtn} onClick={() => removeSvcListItem("case_examples", ei)}>×</button>
                        </li>
                      ))}
                    </ul>
                    <button className={s.inlineAddBtn} onClick={() => addSvcListItem("case_examples")}>+ Add example</button>
                  </article>
                </div>
                <div style={{ marginTop: "var(--space-5)" }}>
                  <ServiceSeoPanel svc={svc} patch={patchSvc} />
                </div>
              </div>
            </div>
          );
        })()}

        {/* ══ ABOUT PAGE EDITOR ═════════════════════════════════ */}
        {activePage === "about" && (
          <div className="section">
            <div className="container">
              <span className="pill">About page</span>
              <AppearsOn paths={[{ label: "About", href: "/about" }]} />
              <EditableText
                value={c.about.heading}
                onChange={v => ps("about", { heading: v })}
                tag="h1"
                className={pageStyles.sectionHeading}
              />
              <EditableText
                value={c.about.lead}
                onChange={v => ps("about", { lead: v })}
                tag="p"
                className={`muted ${pageStyles.sectionIntro}`}
                multiline
              />
              <SectionShell
                label="Content cards"
                onAdd={() =>
                  mutate(c => ({
                    ...c,
                    about: {
                      ...c.about,
                      cards: [
                        ...c.about.cards,
                        { title: "New Section", type: "paragraph", content: "Write your content here." },
                      ],
                    },
                  }))
                }
                addLabel="Add card"
              >
                <div className={pageStyles.grid3} style={{ marginTop: "var(--space-5)" }}>
                  {c.about.cards.map((card, i) => (
                    <SectionShell
                      key={i}
                      {...itemTools("about.cards", i, c.about.cards.length)}
                      label={card.title}
                      onRemove={() =>
                        mutate(c => ({
                          ...c,
                          about: { ...c.about, cards: c.about.cards.filter((_, idx) => idx !== i) },
                        }))
                      }
                    >
                      <article className={`card ${pageStyles.diffCard}`} style={{ padding: "var(--space-4)" }}>
                        <EditableText
                          value={card.title}
                          onChange={v => mutate(c => {
                            const cards = [...c.about.cards];
                            cards[i] = { ...cards[i], title: v };
                            return { ...c, about: { ...c.about, cards } };
                          })}
                          tag="h2"
                          className={pageStyles.cardTitle}
                        />
                        {/* Type selector */}
                        <div style={{ display: "flex", alignItems: "center", gap: 6, margin: "8px 0" }}>
                          <span style={{ fontSize: 11, color: "var(--color-subtle)", textTransform: "uppercase", letterSpacing: ".06em" }}>Type:</span>
                          <select
                            value={card.type}
                            onChange={e => mutate(c => {
                              const cards = [...c.about.cards];
                              cards[i] = { ...cards[i], type: e.target.value as AboutCard["type"] };
                              return { ...c, about: { ...c.about, cards } };
                            })}
                            className={s.slideSelect}
                          >
                            <option value="paragraph">Paragraph</option>
                            <option value="list">Bullet list</option>
                            <option value="numbered-list">Numbered list</option>
                          </select>
                        </div>
                        {card.type === "paragraph" && (
                          <EditableText
                            value={card.content ?? ""}
                            onChange={v => mutate(c => {
                              const cards = [...c.about.cards];
                              cards[i] = { ...cards[i], content: v };
                              return { ...c, about: { ...c.about, cards } };
                            })}
                            tag="p"
                            className={`muted ${pageStyles.cardDesc}`}
                            multiline
                          />
                        )}
                        {(card.type === "list" || card.type === "numbered-list") && (
                          <>
                            {(card.items ?? []).map((item, j) => (
                              <div key={j} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                                <span style={{ fontSize: 13, color: "var(--color-muted)" }}>
                                  {card.type === "numbered-list" ? `${j + 1}.` : "•"}
                                </span>
                                <EditableText
                                  value={item}
                                  onChange={v => mutate(c => {
                                    const cards = [...c.about.cards];
                                    const items = [...(cards[i].items ?? [])];
                                    items[j] = v;
                                    cards[i] = { ...cards[i], items };
                                    return { ...c, about: { ...c.about, cards } };
                                  })}
                                  tag="span"
                                  className={`muted ${pageStyles.cardDesc}`}
                                />
                                <button
                                  className={s.inlineRemoveBtn}
                                  style={{ opacity: 1 }}
                                  onClick={() => mutate(c => {
                                    const cards = [...c.about.cards];
                                    const items = (cards[i].items ?? []).filter((_, idx) => idx !== j);
                                    cards[i] = { ...cards[i], items };
                                    return { ...c, about: { ...c.about, cards } };
                                  })}
                                >×</button>
                              </div>
                            ))}
                            <button
                              className={s.inlineAddBtn}
                              onClick={() => mutate(c => {
                                const cards = [...c.about.cards];
                                const items = [...(cards[i].items ?? []), "New item"];
                                cards[i] = { ...cards[i], items };
                                return { ...c, about: { ...c.about, cards } };
                              })}
                            >+ Add item</button>
                          </>
                        )}
                      </article>
                    </SectionShell>
                  ))}
                </div>
              </SectionShell>
            </div>
          </div>
        )}

        {activePage === "about" && <>
        <div className={s.moduleDivider}>
          <span>Company sections</span>
          <p>Shown below the cards on the About page, in this order.</p>
        </div>
        {/* ══ STATS ═════════════════════════════════════════════ */}
        <section className={pageStyles.statsBar}>
          <SectionShell
            label="Stats ticker"
            onAdd={() => mutate(c => ({ ...c, stats: [...c.stats, { value: 0, suffix: "+", label: "New Stat" }] }))}
            addLabel="Add stat"
            className={s.statsEditorShell}
          >
            <div className={s.statsEditorGrid}>
              {c.stats.map((stat, i) => (
                <div key={i} className={s.statsEditorCard}>
                  <button
                    className={s.statsRemoveBtn}
                    title="Remove"
                    aria-label={`Remove ${stat.label}`}
                    onClick={() => { if (window.confirm(`Remove the "${stat.label}" statistic?`)) mutate(c => ({ ...c, stats: c.stats.filter((_, idx) => idx !== i) })); }}
                  >×</button>
                  <div className={s.statsEditorValue}>
                    <input
                      className={s.statsInput}
                      type="number"
                      value={stat.value}
                      onChange={e => mutate(c => {
                        const stats = [...c.stats];
                        stats[i] = { ...stats[i], value: Number(e.target.value) || 0 };
                        return { ...c, stats };
                      })}
                      placeholder="0"
                    />
                    <input
                      className={`${s.statsInput} ${s.statsSuffixInput}`}
                      value={stat.suffix}
                      onChange={e => mutate(c => {
                        const stats = [...c.stats];
                        stats[i] = { ...stats[i], suffix: e.target.value };
                        return { ...c, stats };
                      })}
                      placeholder="+, %, /7"
                    />
                  </div>
                  <input
                    className={`${s.statsInput} ${s.statsLabelInput}`}
                    value={stat.label}
                    onChange={e => mutate(c => {
                      const stats = [...c.stats];
                      stats[i] = { ...stats[i], label: e.target.value };
                      return { ...c, stats };
                    })}
                    placeholder="Label"
                  />
                </div>
              ))}
            </div>
          </SectionShell>
        </section>

        {/* ══ DELIVER ═══════════════════════════════════════════ */}
        <section className="section sectionAlt">
          <div className="container">
            <span className="pill">
              <EditableText
                value={c.deliver.badge}
                onChange={v => ps("deliver", { badge: v })}
              />
            </span>
            <EditableText
              value={c.deliver.heading}
              onChange={v => ps("deliver", { heading: v })}
              tag="h2"
              className={pageStyles.sectionHeading}
              multiline
            />
            <EditableText
              value={c.deliver.intro}
              onChange={v => ps("deliver", { intro: v })}
              tag="p"
              className={`muted ${pageStyles.sectionIntro}`}
              multiline
            />
            <SectionShell
              label="Service Cards"
              onAdd={() =>
                mutate(c => ({
                  ...c,
                  deliver: {
                    ...c.deliver,
                    cards: [
                      ...c.deliver.cards,
                      { icon: "⚡", title: "New Service", desc: "Describe this service.", href: "/services" },
                    ],
                  },
                }))
              }
              addLabel="Add card"
            >
              <div className={pageStyles.grid3}>
                {c.deliver.cards.map((card, i) => (
                  <SectionShell
                    key={i}
                    {...itemTools("deliver.cards", i, c.deliver.cards.length)}
                    label={`Card ${i + 1}`}
                    onRemove={() =>
                      mutate(c => ({
                        ...c,
                        deliver: {
                          ...c.deliver,
                          cards: c.deliver.cards.filter((_, idx) => idx !== i),
                        },
                      }))
                    }
                  >
                    <div className={`card ${pageStyles.deliverCard}`}>
                      <EditableText
                        value={card.icon}
                        onChange={v => patchDeliverCard(i, { icon: v })}
                        className={pageStyles.deliverIcon}
                        placeholder="Emoji icon"
                      />
                      <EditableText
                        value={card.title}
                        onChange={v => patchDeliverCard(i, { title: v })}
                        tag="h3"
                        className={pageStyles.cardTitle}
                      />
                      <EditableText
                        value={card.desc}
                        onChange={v => patchDeliverCard(i, { desc: v })}
                        tag="p"
                        className={`muted ${pageStyles.cardDesc}`}
                        multiline
                      />
                      {(() => {
                        const slug = card.href?.replace("/services/", "").replace("/", "");
                        const hasDetail = slug && c.services_page.items.some(s => s.slug === slug);
                        return hasDetail ? (
                          <button
                            className={s.viewDetailBtn}
                            onClick={() => { setSelectedServiceSlug(slug); setActivePage("service-detail"); }}
                          >
                            Edit page content →
                          </button>
                        ) : (
                          <span className={pageStyles.cardArrow}>Learn more →</span>
                        );
                      })()}
                    </div>
                  </SectionShell>
                ))}
              </div>
            </SectionShell>
          </div>
        </section>

        {/* ══ WHY VIZIA ═════════════════════════════════════════ */}
        <section className="section">
          <div className="container">
            <span className="pill">
              <EditableText
                value={c.why.badge}
                onChange={v => ps("why", { badge: v })}
              />
            </span>
            <EditableText
              value={c.why.heading}
              onChange={v => ps("why", { heading: v })}
              tag="h2"
              className={pageStyles.sectionHeading}
              multiline
            />
            <EditableText
              value={c.why.intro}
              onChange={v => ps("why", { intro: v })}
              tag="p"
              className={`muted ${pageStyles.sectionIntro}`}
              multiline
            />
            <SectionShell
              label="Differentiators"
              onAdd={() =>
                mutate(c => ({
                  ...c,
                  why: {
                    ...c.why,
                    items: [...c.why.items, { icon: "✦", title: "New Point", copy: "Why this matters." }],
                  },
                }))
              }
              addLabel="Add item"
            >
              <div className={pageStyles.grid5}>
                {c.why.items.map((item, i) => (
                  <SectionShell
                    key={i}
                    {...itemTools("why.items", i, c.why.items.length)}
                    label={`Item ${i + 1}`}
                    onRemove={() =>
                      mutate(c => ({
                        ...c,
                        why: { ...c.why, items: c.why.items.filter((_, idx) => idx !== i) },
                      }))
                    }
                  >
                    <article className={`card ${pageStyles.diffCard}`}>
                      <EditableText
                        value={item.icon}
                        onChange={v => patchWhyItem(i, { icon: v })}
                        className={pageStyles.diffIcon}
                        placeholder="Icon"
                      />
                      <EditableText
                        value={item.title}
                        onChange={v => patchWhyItem(i, { title: v })}
                        tag="h3"
                        className={pageStyles.cardTitle}
                      />
                      <EditableText
                        value={item.copy}
                        onChange={v => patchWhyItem(i, { copy: v })}
                        tag="p"
                        className={`muted ${pageStyles.cardDesc}`}
                        multiline
                      />
                    </article>
                  </SectionShell>
                ))}
              </div>
            </SectionShell>
          </div>
        </section>

        {/* ══ INDUSTRIES ════════════════════════════════════════ */}
        <section className="section sectionAlt">
          <div className="container">
            <span className="pill">
              <EditableText
                value={c.industries.badge}
                onChange={v => ps("industries", { badge: v })}
              />
            </span>
            <EditableText
              value={c.industries.heading}
              onChange={v => ps("industries", { heading: v })}
              tag="h2"
              className={pageStyles.sectionHeading}
              multiline
            />
            <EditableText
              value={c.industries.intro}
              onChange={v => ps("industries", { intro: v })}
              tag="p"
              className={`muted ${pageStyles.sectionIntro}`}
              multiline
            />
            <SectionShell
              label="Industry Cards"
              onAdd={() =>
                mutate(c => ({
                  ...c,
                  industries: {
                    ...c.industries,
                    items: [
                      ...c.industries.items,
                      { name: "New Industry", icon: "🏢", desc: "Description." },
                    ],
                  },
                }))
              }
              addLabel="Add industry"
            >
              <div className={pageStyles.grid3}>
                {c.industries.items.map((ind, i) => (
                  <SectionShell
                    key={i}
                    {...itemTools("industries.items", i, c.industries.items.length)}
                    label={`Industry ${i + 1}`}
                    onRemove={() =>
                      mutate(c => ({
                        ...c,
                        industries: {
                          ...c.industries,
                          items: c.industries.items.filter((_, idx) => idx !== i),
                        },
                      }))
                    }
                  >
                    <article className={`card ${pageStyles.industryCard}`}>
                      <EditableText
                        value={ind.icon}
                        onChange={v => patchIndustryItem(i, { icon: v })}
                        className={pageStyles.industryIcon}
                        placeholder="Icon"
                      />
                      <EditableText
                        value={ind.name}
                        onChange={v => patchIndustryItem(i, { name: v })}
                        tag="h3"
                        className={pageStyles.cardTitle}
                      />
                      <EditableText
                        value={ind.desc}
                        onChange={v => patchIndustryItem(i, { desc: v })}
                        tag="p"
                        className={`muted ${pageStyles.cardDesc}`}
                        multiline
                      />
                    </article>
                  </SectionShell>
                ))}
              </div>
            </SectionShell>
          </div>
        </section>

        {/* ══ TECH STACK ════════════════════════════════════════ */}
        <section className="section">
          <div className="container">
            <span className="pill">
              <EditableText
                value={c.stack.badge}
                onChange={v => ps("stack", { badge: v })}
              />
            </span>
            <EditableText
              value={c.stack.heading}
              onChange={v => ps("stack", { heading: v })}
              tag="h2"
              className={pageStyles.sectionHeading}
              multiline
            />
            <EditableText
              value={c.stack.intro}
              onChange={v => ps("stack", { intro: v })}
              tag="p"
              className={`muted ${pageStyles.sectionIntro}`}
              multiline
            />
            <SectionShell
              label="Stack Categories"
              onAdd={() =>
                mutate(c => ({
                  ...c,
                  stack: {
                    ...c.stack,
                    items: [...c.stack.items, { title: "New Category", items: ["Technology"] }],
                  },
                }))
              }
              addLabel="Add category"
            >
              <div className={pageStyles.stackGrid}>
                {c.stack.items.map((cat, i) => (
                  <SectionShell
                    key={i}
                    {...itemTools("stack.items", i, c.stack.items.length)}
                    label={`Category ${i + 1}`}
                    onRemove={() =>
                      mutate(c => ({
                        ...c,
                        stack: {
                          ...c.stack,
                          items: c.stack.items.filter((_, idx) => idx !== i),
                        },
                      }))
                    }
                  >
                    <article className={`card ${pageStyles.stackCard}`}>
                      <EditableText
                        value={cat.title}
                        onChange={v => patchStackCat(i, { title: v })}
                        tag="h3"
                        className={pageStyles.stackTitle}
                      />
                      <ul className={pageStyles.stackList}>
                        {cat.items.map((it, j) => (
                          <li key={j} className={pageStyles.stackItem}>
                            <span className={pageStyles.stackDot} />
                            <EditableText
                              value={it}
                              onChange={v => {
                                const items = [...cat.items];
                                items[j] = v;
                                patchStackCat(i, { items });
                              }}
                            />
                            <button
                              className={s.inlineRemoveBtn}
                              onClick={() => {
                                const items = cat.items.filter((_, idx) => idx !== j);
                                patchStackCat(i, { items });
                              }}
                              title="Remove"
                            >
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                      <button
                        className={s.inlineAddBtn}
                        onClick={() => patchStackCat(i, { items: [...cat.items, "New item"] })}
                      >
                        + Add item
                      </button>
                    </article>
                  </SectionShell>
                ))}
              </div>
            </SectionShell>
          </div>
        </section>

        {/* ══ TESTIMONIALS ══════════════════════════════════════ */}
        <section className="section sectionAlt">
          <div className="container">
            <span className="pill">
              <EditableText
                value={c.testimonials.badge}
                onChange={v => ps("testimonials", { badge: v })}
              />
            </span>
            <EditableText
              value={c.testimonials.heading}
              onChange={v => ps("testimonials", { heading: v })}
              tag="h2"
              className={pageStyles.sectionHeading}
              multiline
            />
            <EditableText
              value={c.testimonials.intro}
              onChange={v => ps("testimonials", { intro: v })}
              tag="p"
              className={`muted ${pageStyles.sectionIntro}`}
              multiline
            />
            <SectionShell
              label="Testimonials"
              onAdd={() =>
                mutate(c => ({
                  ...c,
                  testimonials: {
                    ...c.testimonials,
                    items: [
                      ...c.testimonials.items,
                      { quote: "Excellent work!", name: "Client Name", org: "Company", initials: "CN" },
                    ],
                  },
                }))
              }
              addLabel="Add testimonial"
            >
              <div className={pageStyles.grid3}>
                {c.testimonials.items.map((t, i) => (
                  <SectionShell
                    key={i}
                    {...itemTools("testimonials.items", i, c.testimonials.items.length, true)}
                    label={`Testimonial ${i + 1}`}
                    onRemove={() =>
                      mutate(c => ({
                        ...c,
                        testimonials: {
                          ...c.testimonials,
                          items: c.testimonials.items.filter((_, idx) => idx !== i),
                        },
                      }))
                    }
                  >
                    <figure className={`card ${pageStyles.testimonialCard}`}>
                      <div className={pageStyles.quoteIcon}>"</div>
                      <blockquote>
                        <EditableText
                          value={t.quote}
                          onChange={v => patchTestimonial(i, { quote: v })}
                          tag="p"
                          className={`muted ${pageStyles.quoteText}`}
                          multiline
                        />
                      </blockquote>
                      <figcaption className={pageStyles.testimonialMeta}>
                        <div className={pageStyles.avatar}>
                          <EditableText
                            value={t.initials}
                            onChange={v => patchTestimonial(i, { initials: v })}
                            placeholder="AB"
                          />
                        </div>
                        <div>
                          <EditableText
                            value={t.name}
                            onChange={v => patchTestimonial(i, { name: v })}
                            tag="strong"
                            className={pageStyles.testimonialName}
                          />
                          <EditableText
                            value={t.org}
                            onChange={v => patchTestimonial(i, { org: v })}
                            tag="span"
                            className={`muted ${pageStyles.testimonialOrg}`}
                          />
                        </div>
                      </figcaption>
                    </figure>
                  </SectionShell>
                ))}
              </div>
            </SectionShell>
          </div>
        </section>

        {/* ══ TEAM ══════════════════════════════════════════════ */}
        <section className={c.team.enabled ? "section" : "section sectionAlt"}>
          <div className="container">
            {/* Toggle */}
            <button
              className={`${s.sectionToggle} ${c.team.enabled ? s.sectionToggleOn : ""}`}
              onClick={() => ps("team", { enabled: !c.team.enabled })}
            >
              {c.team.enabled ? "✓ Team section ON" : "○ Team section OFF"} — click to toggle
            </button>

            {c.team.enabled && (
              <>
                <span className="pill">
                  <EditableText value={c.team.badge} onChange={v => ps("team", { badge: v })} />
                </span>
                <EditableText
                  value={c.team.heading}
                  onChange={v => ps("team", { heading: v })}
                  tag="h2"
                  className={pageStyles.sectionHeading}
                  multiline
                />
                <EditableText
                  value={c.team.intro}
                  onChange={v => ps("team", { intro: v })}
                  tag="p"
                  className={`muted ${pageStyles.sectionIntro}`}
                  multiline
                />
                <SectionShell
                  label="Team Members"
                  onAdd={() =>
                    mutate(c => ({
                      ...c,
                      team: {
                        ...c.team,
                        members: [
                          ...c.team.members,
                          { name: "New Member", role: "Role", photo: "", bio: "Short bio." },
                        ],
                      },
                    }))
                  }
                  addLabel="Add member"
                >
                  <div className={pageStyles.teamGrid}>
                    {c.team.members.map((m, i) => (
                      <SectionShell
                        key={i}
                        {...itemTools("team.members", i, c.team.members.length, true)}
                        label={`Member ${i + 1}`}
                        onRemove={() =>
                          mutate(c => ({
                            ...c,
                            team: {
                              ...c.team,
                              members: c.team.members.filter((_, idx) => idx !== i),
                            },
                          }))
                        }
                      >
                        <article className={`card ${pageStyles.teamCard}`}>
                          <div className={pageStyles.teamPhotoWrap}>
                            {m.photo
                              ? <img src={m.photo} alt={m.name} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
                              : <div className={pageStyles.teamPhotoPlaceholder}>{m.name.charAt(0)}</div>}
                          </div>
                          <div style={{ marginTop: 8 }}>
                            <SupabaseUploader
                              folder="team"
                              currentUrl={m.photo}
                              label={m.name}
                              onUploaded={v => patchTeamMember(i, { photo: v })}
                              adminPassword={pw}
                            />
                          </div>
                          <EditableText
                            value={m.name}
                            onChange={v => patchTeamMember(i, { name: v })}
                            tag="h3"
                            className={pageStyles.teamName}
                          />
                          <EditableText
                            value={m.role}
                            onChange={v => patchTeamMember(i, { role: v })}
                            tag="p"
                            className={pageStyles.teamRole}
                          />
                          <EditableText
                            value={m.bio}
                            onChange={v => patchTeamMember(i, { bio: v })}
                            tag="p"
                            className={`muted ${pageStyles.teamBio}`}
                            multiline
                          />
                        </article>
                      </SectionShell>
                    ))}
                  </div>
                </SectionShell>
              </>
            )}
            {!c.team.enabled && (
              <p className="muted" style={{ marginTop: 0, fontSize: 14 }}>
                Enable the Team section above to add and edit team members.
              </p>
            )}
          </div>
        </section>

        {/* ══ CTA ═══════════════════════════════════════════════ */}
        <section className="section">
          <div className="container">
            <div className={pageStyles.ctaCard}>
              <div className={pageStyles.ctaGlow} aria-hidden="true" />
              <span className="pill">
                <EditableText
                  value={c.cta.badge}
                  onChange={v => ps("cta", { badge: v })}
                />
              </span>
              <EditableText
                value={c.cta.heading}
                onChange={v => ps("cta", { heading: v })}
                tag="h2"
                className={pageStyles.ctaHeading}
                multiline
              />
              <EditableText
                value={c.cta.copy}
                onChange={v => ps("cta", { copy: v })}
                tag="p"
                className={`muted ${pageStyles.ctaCopy}`}
                multiline
              />
              <div className={pageStyles.ctaActions}>
                <span className="btn btnPrimary">Book Consultation</span>
                <span className="btn">View All Services</span>
              </div>
            </div>
          </div>
        </section>

        <div style={{ height: 80 }} />
        </>}

        {activePage === "contact" && <ContactPageModule c={c} mutate={mutate} />}
        {activePage === "book" && <BookPageModule c={c} mutate={mutate} />}
        {activePage === "site" && <SiteModule c={c} mutate={mutate} />}
        {activePage === "seo" && <SeoModule c={c} mutate={mutate} />}

      </div>
    </div>
  );
}
