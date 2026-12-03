# Admin Dashboard ↔ Public Website Synchronisation Audit — vizia.co.ke

**Date:** 2026-12-03 · **Branch:** `feature/cms-sync` (from `audit/backend-supabase`), uncommitted · **Not deployed**

## H. Final assessment (summary)

**PARTIALLY SYNCHRONISED.**

**What now works:**
- Every content section that is part of the public pages can be edited in the admin dashboard and was verified end to end. The test drove the real browser editor, the real API and the real Supabase client against an isolated Postgres database, then checked the public pages.
- The 51 checks covered:
  - create, edit, delete, publish, unpublish and reorder;
  - changes persisting after a refresh;
  - validation of bad input;
  - database failures and concurrent edits.

**What is not verified yet:**
- These flows have not run against the live Supabase project; no credentials were available.
- Two owner actions remain (section G).

**Deliberately not editable:** the Privacy Policy text and the brand logo/illustration.

---

## A. Public website content inventory

| Route | Sections | Source before | Editable before | Source now |
|---|---|---|---|---|
| `/` | Header (logo, email, phone, WhatsApp); eyebrow, headline, supporting text, primary button; "Explore VIZIA" links; door illustration | Headline/button from `site_content`; **email, phone, WhatsApp hard-coded** | Partly. The editor showed a different, retired homepage design | `site_content`: Home + Site settings |
| `/about` | Heading, lead, 6 content cards; stats ticker; What we deliver; Why VIZIA; Industries; Tech stack; Team; CTA | `site_content` | Yes, but stats…CTA were edited under **"Home"** although they appear on About | `site_content`: About |
| `/services` | Heading, lead, service cards | `site_content` | Yes | `site_content`: Services |
| `/services/{slug}` (12 managed) | Name, summary, overview, technologies, benefits, case examples, related | `site_content`, **except 5 slugs**: web-development, cyber-security, artificial-intelligence, network-engineering and iot-solutions were served by hard-coded route folders that **ignored editor changes** | Editable, but the edits never appeared for those 5 | `site_content`: Services → detail |
| `/services/{slug}` (7 built-in only) | mobile-app-development, data-science, automation-systems, smart-cctv-installation, it-consultation, machine-learning, natural-language-processing | Hard-coded `src/content/services.ts` (not on the Services list; linked from the footer) | No | Still built-in; one click in Services brings any of them into the editor |
| `/contact` | Heading, lead, form, "What happens next", email/phones/WhatsApp, response times | Email/phones from `site_content`; **text, WhatsApp number hard-coded** | Email/phones only | `site_content`: Contact + Site settings |
| `/book-consultation` | Heading, lead, form, "What to prepare" | **Hard-coded** | No | `site_content`: Book consultation |
| `/privacy-policy` | Legal text | Hard-coded | No | Unchanged (legal text kept under version control) |
| Header (all inner pages) | Nav links, CTA button | `site_content.nav` | **No editor** | `site_content`: Site settings |
| Footer (all inner pages) | Tagline, email, phones, WhatsApp, company links, service links, copyright | **Entirely hard-coded** | No | `site_content`: Site settings |
| SEO (`<title>`, description, Open Graph) | Per page | **Hard-coded** in each page | No | `site_content`: SEO, plus per-service SEO |
| `/sitemap.xml` | Service URLs | Built from `site_content`, but **generated once at build time** | — | Generated per request; excludes hidden services |

**Not present on the public site, so no modules were built** (no new public sections were invented): Testimonials (removed from the About page and the editor at the owner's request), Solutions, Projects/Portfolio, Clients/Partners/logos, social media links, physical address.

## B. Admin dashboard audit (before)

The editor is one page (`/admin`) with a single shared password, editing one JSON document.

| Finding | Impact |
|---|---|
| The "Home" canvas edited the **retired** homepage (hero image/video slides, secondary button, auto-play) plus sections that now render on **/about** | Admins could not tell what they were changing; image/slide controls had no public effect |
| No editor for navigation, footer, SEO, the WhatsApp number, booking page or contact page text | Routine changes required code edits |
| 5 service pages ignored editor content (hard-coded route folders took precedence over the dynamic route) | Edits saved "successfully" but never appeared |
| Contact details edited in two places (Home canvas and Contact) | Duplicate mechanism |
| No publish/unpublish and no reordering anywhere; deletes had no confirmation | Requirement gaps; accidental deletes |
| Admin load silently fell back to the bundled JSON when the database read failed | An admin could load stale content and overwrite the database with it |
| No protection against two admins overwriting each other | Silent data loss |
| Weak save validation (shape only): `javascript:` links accepted | Stored XSS risk via editable links |
| Success message: "Changes will appear … within 30 seconds" | Inaccurate; the database was read per request |
| Sitemap prerendered at build | Service changes invisible to search engines until a redeploy |

## C. Content mapping (after)

| Admin module | Public sections it manages |
|---|---|
| **Home** | `/` eyebrow, headline (closing words shown in red, with live preview), supporting text, button label and link |
| **About** | `/about` heading, lead, cards (add/remove/reorder, paragraph or list type); stats; What we deliver; Why VIZIA; Industries; Tech stack; Team (section on/off, member publish/unpublish, photo upload); CTA |
| **Services** | `/services` heading, lead, service list (add, delete with confirmation, publish/unpublish, reorder, slug); detail page content; per-service SEO title, description and keywords; "bring in" for the 7 built-in pages |
| **Contact** | `/contact` heading, introduction, next steps, response times, note |
| **Book consultation** | `/book-consultation` heading, introduction, checklist, note |
| **Site settings** | Header nav and CTA (also the home page "Explore VIZIA" list); email; main phone (home page); phone list (contact page and footer); WhatsApp number (every WhatsApp button); footer tagline, copyright, company links, service links |
| **SEO** | Title, meta description and optional sharing image for Home, Services, About, Contact and Book consultation, with a search-result preview |

Every module shows **"Changes appear on: …"** with links to the affected public pages.

## D. Database and API audit

- **Table:** `public.site_content`, one row (`id = 1`) with `content jsonb` and `updated_at`. RLS is on, with no public policies (from the earlier audit's migration). The application reads and writes only with the service-role key, on the server. **No schema change or new table was needed, and no migration was created.**
- **Live record (read through the public endpoint, unchanged):**
  - It has 13 sections and passes the new validation with **0 problems**, so editors will not be blocked after deploy.
  - It still contains `htechnob@gmail.com` and 3 phone numbers.
  - The `/blog` nav link is filtered out on read.
  - It still holds an empty `testimonials` section, which the site no longer uses (left in place; nothing is deleted).
  - Team photos are stored as inline base64 (about 106 KB), see G.
- **Fallback** (`public/site-content.json`):
  - It had drifted from live (headline, team, stack). It is now aligned with the live text, except for the owner's requested email and main phone, and the removed blog link.
  - The fallback is used only when no row exists or the database is unreachable.
- **`/api/site-content`:**
  - `GET`, public: normalised content.
  - `GET` with admin header: strict, so it returns 503 instead of fallback content when the database is unreachable, and it includes a version header.
  - `POST`, admin only: size limit (1 MB), field-level validation (422 with a list of problems), atomic compare-and-set on `updated_at` (409 on concurrent edits), 502 with a plain message on database failure, then `revalidatePath("/", "layout")`.
- **Reads and writes** now go through one module (`src/lib/content.ts`) for both the public pages and the editor. Defaults fill sections missing from older stored content, so existing records keep working.

## E. Implementation summary

**New**
- `src/lib/content-schema.ts`:
  - field validation, including safe links (only `/`, `#`, `https:`, `mailto:` and `tel:`), email/phone/WhatsApp formats, unique URL-safe slugs and length limits;
  - `withDefaults`;
  - `isPublished`.
- `src/lib/page-seo.ts`: metadata from editable SEO fields, falling back to the previous built-in values.
- `src/app/admin/modules.tsx`, `FormControls.tsx`, `forms.module.css`: Home, Site settings, Contact, Book consultation and SEO modules, the per-service SEO panel and the built-in-services import.
- `tests/content-schema.test.mts` and `npm test`: 11 unit tests.

**Changed**
- `src/lib/content.ts`:
  - types for the new fields;
  - the shared read and write store with version checking;
  - strict reads for admin;
  - removed the HTTP self-fetch of the fallback;
  - `publicView` drops nav and footer links to hidden services.
- `src/app/api/site-content/route.ts`: validation details, conflict detection, accurate errors, layout-wide revalidation.
- `src/app/admin/page.tsx`:
  - module tabs;
  - About now holds the company sections;
  - the retired hero canvas was removed (its data is preserved);
  - publish, reorder and confirm controls on every list;
  - Discard/Reload;
  - unsaved-changes warning;
  - accurate save messages;
  - validation details;
  - service publish toggle and SEO.
- `src/app/admin/EditorComponents.tsx`: `SectionShell` toolbar (reorder, publish, confirmed remove) and `moveItem`.
- `src/app/admin/admin.module.css`, `editor.module.css`: tabs, toolbar, mobile admin bar.
- `src/app/services/[slug]/page.tsx`: one route for all services; editor content wins, hidden services return 404, built-in pages remain for unmanaged slugs.
- **Deleted** the 12 identical per-service route folders that shadowed editor content.
- Content and SEO now come from the editor in:
  - `src/app/page.tsx`, `about/page.tsx`, `services/page.tsx`, `contact/page.tsx`, `book-consultation/page.tsx`;
  - `src/components/SiteFooter.tsx`, `landing/LandingPage.tsx`, `CompanySections.tsx`;
  - `WhatsAppLink.tsx`, `FloatingWhatsAppButton.tsx`, `src/lib/whatsapp.ts`, `src/app/layout.tsx`.
- `src/app/sitemap.ts`: dynamic, published services only.
- `public/site-content.json`: new sections (defaults equal the current hard-coded text) and alignment with the live text.
- `src/lib/seo.ts`: exported a type. `tsconfig.json` excludes `tests/`. `package.json` gains the `test` script.

**Authentication is untouched:**
- `src/lib/admin-auth.ts` is unchanged, as are the password header, the verification and the login request.
- The only login-screen change is the error text. A wrong password still says "Incorrect password"; other failures, such as the database being unavailable, now say so instead of claiming the password was wrong.

## F. Functional testing results

**Environment:**
- A production build (`next build` + `next start`) of this branch.
- The real `@supabase/supabase-js` client, pointed at a local PostgREST stand-in backed by **embedded Postgres 16 (PGlite)**, using the same `site_content` table definition as the migration.
- Real Chrome via Playwright.
- No production data was read or written, except **read-only** GETs of public vizia.co.ke pages for comparison.

| Test | Result |
|---|---|
| Retrieve (empty database → defaults; saved row → editor) | ✅ |
| Edit: home headline and button → database row → `/` | ✅ |
| Edit: email, main phone, WhatsApp, footer tagline → `/`, footer, `/contact`, WhatsApp links | ✅ |
| Reorder nav → header order | ✅ |
| Unpublish service → hidden on `/services`, URL 404, removed from sitemap and footer | ✅ |
| Reorder services → public order | ✅ |
| Delete service (confirmation dialog) → only that record removed | ✅ |
| Service SEO title and description → `<title>`, meta | ✅ |
| Bring a built-in service into the editor → listed on `/services` | ✅ |
| Page SEO (About), Contact heading, Book heading → public pages | ✅ |
| Refresh/re-login → saved values persist | ✅ |
| Invalid input (`javascript:` link) → 422 with field path; database unchanged | ✅ |
| Concurrent editors → second save wins, stale save gets 409; nothing overwritten | ✅ |
| Discard changes → reloads saved content | ✅ |
| Database outage → save shows error (no false success), editor refuses to load, public site stays up, nothing stored | ✅ |
| No password or wrong password → 401 on save | ✅ |
| No browser errors in editor | ✅ |
| Editor at 390, 768 and 1440 px: all 7 modules without sideways scroll | ✅ |
| `/about` has no testimonials section; content that still contains the old `testimonials` section saves (200) and is not shown | ✅ |
| **Total** | **51/51** (rerun after testimonials were removed) |

**Other checks:**

| Check | Result |
|---|---|
| Unit tests (`npm test`) | ✅ 11/11 |
| API tests (`hb-technologies-api`, `npm test`) | ✅ 18/18 |
| API route verification (`scripts/verify-api-routes.mjs`, prod-admin) | ✅ all pass |
| Type check | ✅ clean |
| Lint | 25 errors / 10 warnings, all in files not changed by this work (previous baseline 26 / 11) |
| Production build | ✅ |
| Public layout (7 pages × 14 viewport sizes): header overlap and sideways scroll | ✅ none |
| SEO regression versus live (status, `<title>`, description, canonical, `<h1>` on 13 URLs) | ✅ identical, except the meta descriptions of `/services/web-development` and `/services/cyber-security` (see G3) |
| **Live Supabase / production** | ⚠️ **Not verified.** No credentials; nothing deployed |

## G. Outstanding issues and owner actions

1. **After deploying, update the email once:**
   - The live database still stores `htechnob@gmail.com`. The home page header and footer, which were hard-coded, now read from the database, so they would show it.
   - Open **Admin → Site settings → Contact details**, set `viziatechnologies@gmail.com` and save.
   - The main phone (+254 143 588 619) and WhatsApp number are filled from the defaults automatically. Saving once also stores them.
2. **Footer phone list:** the footer now shows the database's 3 numbers. The hard-coded footer had 4; +254 785 773 554 had already been removed from the contact page via the editor.
3. **Five service pages change appearance:**
   - Affected: web-development, cyber-security, artificial-intelligence, network-engineering, iot-solutions.
   - They previously showed hard-coded text the editor could not change. They now show the editor's content and layout, which is what this work requires.
   - Headings are unchanged; two meta descriptions differ.
   - To keep the old descriptions, paste them into each service's SEO fields.
4. **Team photos are stored inline** in the content record (about 106 KB of base64). This slows every page read and counts toward the 1 MB save limit. Re-upload them with the photo uploader so they live in Supabase Storage.
5. **Content typos** in live data, fixable in the editor: Tech stack "Doker".
6. **Not editable by design:** Privacy Policy (legal text), logo and landing illustration, form fields and email templates.
7. **Retired hero data:** image/video slides, secondary button and auto-play remain stored but are not shown by the current home page. The editor no longer shows them.
8. **During a database outage,** visitors see the fallback file, which is now aligned with live. Concurrency protection needs the `updated_at` column, which the earlier migration defines. Rows without it fall back to last-save-wins.
9. **Still pending from the backend audit:**
   - `ADMIN_PASSWORD`, `API_URL` and `INTERNAL_API_SECRET` on Vercel;
   - review and approval of the RLS migration.
10. **Verify on production after deploy:** sign in, change one field in each module, check the page, and revert.
11. **Minor UI:** the site-wide cookie banner also appears in the editor until it is dismissed.
