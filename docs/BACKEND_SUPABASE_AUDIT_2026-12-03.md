# Backend & Supabase Integration Audit — vizia.co.ke

**Date:** 2026-12-03 · **Branch:** `audit/backend-supabase` · **Scope:** `hb-technologies` (Next.js on Vercel), `hb-technologies-api` (Express), Supabase schema/RLS/storage

## A. Overall status

The code-level defects found are fixed and tested, but **two critical problems are live in production today and need configuration changes only the owner can make**:

1. **The admin editor accepts the default password `vizia-admin` on vizia.co.ke** (verified with a read-only request). Anyone can rewrite site content and upload files.
2. **Contact and consultation forms do not work in production**: `/api/consultation` returns `500 API_URL_NOT_CONFIGURED`, so every enquiry fails.

The live database's RLS could not be inspected (no credentials were available). The repository's schema files grant anonymous write and delete access to the storage bucket and content tables; a migration that removes this was tested in an embedded Postgres but **has not been applied**.

**Final assessment: PARTIALLY FUNCTIONAL** (see L).

## B. Architecture overview

```
Browser ──► Next.js on Vercel (vizia.co.ke)
              ├─ pages: server-render content from site_content (Supabase, service role)
              │          → fallback: /site-content.json → bundled JSON
              ├─ /api/site-content  GET public / POST admin  ──► Supabase site_content (service role)
              ├─ /api/upload        POST admin               ──► Supabase Storage vizia-media (service role)
              ├─ /api/admin-debug   GET admin                ──► Supabase (service role, read)
              ├─ /api/hero-config   GET public / POST admin  ──► local JSON file (legacy; read-only on Vercel)
              └─ /api/consultation  POST public ──► Express API (Render) /consultation
                                                        ├─ Supabase consultations (service role)
                                                        ├─ SMTP / webhook email
                                                        └─ WhatsApp Cloud API
Express API also exposes: /health, /services, /blog (unused by site), /auth (unused), /debug/email-test
```

- **No browser code talks to Supabase.** All Supabase access is server-side with the service-role key. The anon-key client (`src/lib/supabase.ts`) was dead code and has been removed.
- **No end-user authentication exists.** The admin editor uses one shared password in an `x-admin-password` header. The Express `/auth` JWT login has no consumer in the website.

## C. Supabase connectivity

| Check | Result | How verified |
|---|---|---|
| Live site renders content | ✅ All public pages return 200 | Live, read-only |
| `site_content` loads from Supabase in production | ⚠️ Not determinable | The page renders with either source; no credentials |
| Service-role key never sent to the browser | ✅ | Code review: only server routes read it; no `NEXT_PUBLIC_` secret |
| Missing config produces clear errors | ✅ Fixed | Startup now warns about missing `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `API_URL`, `INTERNAL_API_SECRET` (tested on a local production build) |
| Database requests execute | ⚠️ Not verified live | No credentials; verified against an embedded Postgres and test doubles |

## D. Database audit

Tables the code uses: `site_content`, `consultations`, `users`, `audit_logs` (plus unused `services`, `blog_posts`, `hero_slides`, `team_members`).

| Item | Finding |
|---|---|
| `site_content` | **Used by the app but defined in no schema file.** Its live columns and RLS are unknown. The migration defines it (`id = 1` singleton, `jsonb`, RLS on, no policies). |
| `consultations` columns vs. API insert | ✅ Match (`full_name`, `email`, `service_interest`, `source`, `ip_address`, `email_sent`, …) |
| Consultation insert | ✅ Fixed: now `insert().select('id').single()`; previously returned no id, so logs recorded `consultationId: undefined` |
| Email-status UPDATE | ❌→✅ **Updated every unsent row for that email address**, not the new one. Now updates by `id`. |
| Duplicate detection | ❌→✅ Recorded the attempt *before* the insert, so a DB failure blocked the visitor's retry for 5 minutes. Now recorded only after success. |
| Indexes | ✅ Present on `consultations` (created_at, email, status, source) and `audit_logs` |
| `audit_logs` growth | ⚠️ Every API request wrote a row plus a disk log line. `/health` probes are now excluded. Retention should be added. |
| Operations tested | INSERT, UPDATE by id, SELECT (login), all against test doubles and an embedded Postgres. **No production data was read or modified.** |

## E. Security audit

### RLS (from repository SQL, executed in embedded Postgres 16 / PGlite)

| Object | As written in repo | After migration |
|---|---|---|
| `storage.objects` (`vizia-media`) | **anon can INSERT and DELETE any file** | public read only |
| `hero_slides`, `team_members` | **anon can INSERT/UPDATE/DELETE** (`FOR ALL USING (true)`) | public read only |
| `consultations` | anon can INSERT directly, bypassing API validation and rate limits | no public policies (API uses service role) |
| `site_content` | not defined; live state unknown | RLS on, no policies |
| `users`, `audit_logs` | RLS on, no policies ✅ | unchanged |
| `02_rls.sql` | **invalid SQL** (`create policy if not exists`) | fixed (idempotent drop/create) |

### Application security

| Finding | Status |
|---|---|
| Admin routes fall back to `vizia-admin` when `ADMIN_PASSWORD` is unset; **confirmed live** | Code fixed: production now disables admin instead (503). **The live site still needs `ADMIN_PASSWORD` set.** |
| Non-constant-time password and token comparisons | Fixed (SHA-256 plus `timingSafeEqual`) |
| `/api/admin-debug` echoed the first 20 characters of the service-role key | Fixed: presence only |
| Upload accepted any file type (SVG/HTML into a public bucket), any folder name, and a random-number filename | Fixed: MIME allowlist, folder allowlist, UUID names, extension taken from MIME |
| Public API responses leaked database error messages | Fixed (consultation, auth) |
| Visitors were shown internal config messages (`API_URL`, `SUPABASE`) | Fixed: friendly message; details go to server logs |
| Express `/auth` login had no brute-force limit | Fixed: 10 attempts per 15 min per visitor. Recommend removing the endpoint (unused). |
| API logs (visitor emails and IPs) were not git-ignored | Fixed (`logs/` ignored; none were ever committed) |

## F. API audit

| Endpoint | Auth | Status |
|---|---|---|
| `GET /api/site-content` | public; admin if header sent | ✅ (tested dev + prod build) |
| `POST /api/site-content` | admin | ✅ Added JSON, shape and 1 MB size validation (400/422/413) |
| `POST /api/upload` | admin | ✅ Validation added. ⚠️ Effective limit is the platform body limit (see H) |
| `GET /api/admin-debug` | admin | ✅ No credential fragments |
| `GET/POST /api/hero-config` | public / admin | ⚠️ Legacy: POST writes a file, which fails on Vercel; unused by the editor |
| `POST /api/consultation` (proxy) | public | ✅ Code; ❌ **production missing `API_URL`** |
| Express `POST /consultation` | public (CSRF origin check in prod; internal secret) | ✅ 18 automated tests |
| Express `POST /auth` | public | ✅ Rate-limited; unused by the site |
| Express `GET /debug/email-test` | token | ✅ Constant-time compare |
| Express `GET /services`, `/blog` | public | Unused by the website (blog removed) |

## G. Integration testing

| Workflow | Result | Environment |
|---|---|---|
| Contact form → Next proxy → Express API → DB → email status → success message | ✅ Visitor sees confirmation; row stored with the visitor's real IP; email status set on that row | Local production build + real Express app + in-memory DB double + real browser |
| Same, with the API down | ✅ Visitor sees a friendly retry message (no fake success) | Same |
| Duplicate and rate limiting across visitors | ✅ Per visitor (previously shared by all visitors) | Same |
| Admin login, save validation, upload validation | ✅ | Dev server and local production build |
| Admin locked when `ADMIN_PASSWORD` is missing in production | ✅ `vizia-admin` rejected (503) | Local production build |
| Live consultation submission | ❌ 500 `API_URL_NOT_CONFIGURED` | **Live**, empty body (nothing stored) |

## H. Issues discovered

**CRITICAL**
1. Live admin accepts the default password `vizia-admin`: full content takeover and uploads. *Code fixed; needs `ADMIN_PASSWORD` on Vercel.*
2. Live contact and consultation forms fail (Vercel has no `API_URL`). *Needs configuration; see K.*
3. Repository RLS lets anonymous users upload to and delete from `vizia-media`, and modify `hero_slides`/`team_members`. *Migration prepared; live state must be checked.*

**HIGH**
4. Consultation rate limit and duplicate check keyed on the proxy's IP, so 5 submissions in 15 minutes blocked **all** visitors; stored IPs were the server's. *Fixed (needs `INTERNAL_API_SECRET` on both services).*
5. Email-status update modified every unsent consultation for an email address. *Fixed.*
6. Media uploads over ~4.5 MB (Vercel) or 10 MB (Next proxy) could never succeed, despite a "100 MB" limit; errors were misleading. *Now a clear 413; large hero videos need signed direct uploads (recommended follow-up).*
7. Production startup did not check `ADMIN_PASSWORD`, service key or `API_URL`, but required an unused anon key. *Fixed.*

**MEDIUM**
8. Service-role key prefix shown by `/api/admin-debug`. *Fixed.*
9. Upload accepted SVG/HTML and arbitrary folder names. *Fixed.*
10. A failed insert blocked the visitor's retry for 5 minutes. *Fixed.*
11. Database error text returned to the public. *Fixed.*
12. `site_content` table missing from schema files. *Migration adds it.*
13. Direct anon inserts into `consultations` bypass validation and rate limits. *Migration removes the policy.*

**LOW**
14. `02_rls.sql` invalid SQL. *Fixed.*
15. Unused `/auth` login and `users` table. *Rate-limited; recommend removal.*
16. Audit logging on every request, including health probes; no retention. *Probes excluded.*
17. Non-constant-time secret comparisons. *Fixed.*
18. API `logs/` not git-ignored. *Fixed.*

## I. Changes implemented

**Frontend (`hb-technologies`)**
- `src/lib/admin-auth.ts` (new): shared admin guard; no production default; constant-time compare.
- `src/lib/admin-config.ts` (new): edge-safe shared constant.
- `src/app/api/site-content/route.ts`, `hero-config/route.ts`, `admin-debug/route.ts`: use the guard; content validation; no credential echo.
- `src/app/api/upload/route.ts`: type, folder and size validation; dev-only data-URL fallback; generic storage errors.
- `src/app/api/consultation/route.ts`: forwards visitor IP with the internal secret; friendly 502/503.
- `src/lib/env-validation.ts`: warns on the variables that matter; drops the bogus anon-key check.
- `src/app/admin/EditorComponents.tsx`, `src/components/SupabaseUploader.tsx`: accepted types match the server; readable 413 errors.
- `src/lib/supabase.ts`: removed (unused anon client).
- `.env.example`: documents the new behaviour.
- `scripts/verify-api-routes.mjs` (new): HTTP route verification (modes `dev`, `prod-locked`, `prod-admin`).
- `supabase/schema.sql`: secure for fresh installs.
- `supabase/audit_verify_security.sql` (new): **read-only** live RLS/policy report.
- `supabase/migrations/20261203000000_security_hardening.sql` plus `.rollback.sql` (new): **not applied**.

**API (`hb-technologies-api`)**
- `src/app.js` (new; `server.js` now only listens), `src/utils/clientIp.js` (new).
- `src/controllers/consultationController.js`, `authController.js`, `debugController.js`; `src/middleware/rateLimit.js`, `csrfProtection.js`; `src/routes/auth.js`; `src/utils/logger.js`.
- `supabase/sql/00_complete_schema.sql`, `02_rls.sql`; `.gitignore`; `package.json` (`npm test`).
- `test/*.test.js` (new): 18 tests.

## J. Verification results

| Check | Result |
|---|---|
| Type check (frontend) | ✅ `tsc --noEmit` clean |
| Lint (frontend) | 26 errors / 11 warnings, all in files not touched (baseline on `main`: 27 / 11) |
| Lint (API) | 1 error / 1 warning, both existing (`email.js` `AbortController`, `emailService.js`) |
| API tests | ✅ 18/18 (`npm test`). 4 of them fail against the original controller, confirming they detect the fixed defects. |
| Route checks | ✅ dev 20/20 · prod-locked 11/11 · prod-admin 19/19 |
| Production build | ✅ `next build` |
| End-to-end form (browser) | ✅ success and API-down paths (mocked DB) |
| RLS | ✅ 24 checks in embedded Postgres: vulnerable before, closed after, reads and server writes intact, idempotent, rollback works. **Not verified on the live project.** |
| Supabase connectivity | ⚠️ Not verified (no credentials) |
| Live production | Read-only: pages 200, `/blog` 410, admin default password accepted, consultation 500 |

**Verification levels:** *Live* = read-only requests to vizia.co.ke. *Local/test* = production build, embedded Postgres. *Mocks* = Supabase/email/WhatsApp doubles in API tests. *Not verified* = live Supabase data, RLS, storage, email delivery.

## K. Outstanding actions (owner)

1. **Now: Vercel → Settings → Environment Variables (Production)**
   - `ADMIN_PASSWORD`: long random value (16+ characters). Redeploy. After the code here is deployed, the site refuses `vizia-admin` even if this is forgotten.
   - `API_URL`: the Express API's URL (e.g. `https://<service>.onrender.com`).
   - `INTERNAL_API_SECRET`: random value; set the **same** value on the Render API.
   - Confirm `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SUPABASE_URL` are set.
2. **Render API:** confirm it is deployed and `/health` returns 200; set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGINS=https://vizia.co.ke`, `JWT_SECRET` (32+ characters), the email variables and `INTERNAL_API_SECRET`.
3. **Supabase SQL editor:** run `hb-technologies/supabase/audit_verify_security.sql` (read-only) and review it. If it shows anon INSERT/DELETE policies, apply `migrations/20261203000000_security_hardening.sql` (rollback file provided).
4. **After deploying:** `node scripts/verify-api-routes.mjs https://vizia.co.ke prod-admin <password>`, then submit one real enquiry and confirm the row and the email.
5. **Follow-ups:** signed direct uploads for videos; remove unused `/auth`, `/blog`, `/services` API routes and `hero-config` POST; `audit_logs` retention; rotate the admin password, given the default was exposed.

## L. Final assessment

**PARTIALLY FUNCTIONAL.** Public pages work. The primary lead workflow (contact and consultation forms) is down in production, and the admin is exposed through a default password. Both are configuration problems the code changes here make visible and safer, but only the owner can resolve them. Database security fixes are prepared and tested but unapplied. Live Supabase behaviour was not verified.
