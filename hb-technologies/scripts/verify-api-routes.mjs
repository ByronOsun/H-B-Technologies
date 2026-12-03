#!/usr/bin/env node
/**
 * HTTP verification of the Next.js API routes. Sends no request that writes
 * data: content saves are invalid on purpose, and uploads only run where
 * Supabase is not configured (they return an inline data URL).
 *
 * Usage:
 *   node scripts/verify-api-routes.mjs <baseUrl> <mode> [adminPassword]
 *
 * Modes:
 *   dev          local `next dev` without Supabase/API (admin default password)
 *   prod-locked  production build without ADMIN_PASSWORD (admin must be disabled)
 *   prod-admin   production build with ADMIN_PASSWORD (pass it as 3rd argument)
 *
 * Never point "dev" mode at the live site.
 */

const [base = "http://localhost:3000", mode = "dev", argPassword] = process.argv.slice(2);
const password = mode === "dev" ? "vizia-admin" : argPassword;
let failures = 0;

function check(label, cond, detail = "") {
  if (!cond) failures++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${detail ? `  [${detail}]` : ""}`);
}

async function call(method, path, { headers = {}, body } = {}) {
  const res = await fetch(base + path, { method, headers, body, redirect: "manual" });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, text, json };
}

const admin = (pw) => ({ "x-admin-password": pw });
const WRONG = "definitely-not-the-password";

// ── Public content ────────────────────────────────────────────────────────
{
  const r = await call("GET", "/api/site-content");
  check("GET /api/site-content is public and returns content", r.status === 200 && Array.isArray(r.json?.nav?.links), `status ${r.status}`);
  check("public content no longer links to the removed blog", !r.text.includes('"/blog"'));
}

// ── Admin authentication ──────────────────────────────────────────────────
for (const [method, path] of [
  ["GET", "/api/site-content"],
  ["POST", "/api/site-content"],
  ["POST", "/api/upload"],
  ["POST", "/api/hero-config"],
  ["GET", "/api/admin-debug"],
]) {
  const r = await call(method, path, { headers: admin(WRONG) });
  const expected = mode === "prod-locked" ? 503 : 401;
  check(`${method} ${path} rejects a wrong password (${expected})`, r.status === expected, `status ${r.status}`);
}

if (mode === "prod-locked") {
  const r = await call("GET", "/api/site-content", { headers: admin("vizia-admin") });
  check("old default password 'vizia-admin' does NOT work in production", r.status === 503, `status ${r.status}`);
  const d = await call("GET", "/api/admin-debug");
  check("admin-debug is disabled without ADMIN_PASSWORD", d.status === 503, `status ${d.status}`);
} else if (password) {
  const r = await call("GET", "/api/site-content", { headers: admin(password) });
  check("correct admin password is accepted", r.status === 200, `status ${r.status}`);

  if (mode === "prod-admin") {
    const old = await call("GET", "/api/site-content", { headers: admin("vizia-admin") });
    check("old default password 'vizia-admin' is rejected", old.status === 401, `status ${old.status}`);
  }

  const dbg = await call("GET", "/api/admin-debug", { headers: admin(password) });
  check("admin-debug reports presence only (no credential fragments)",
    dbg.status === 200 && !/eyJ|sb_secret|\(.*\.\.\.\)/.test(dbg.text), dbg.text.slice(0, 120));

  // Content save validation (all invalid: nothing is written)
  const save = (body) => call("POST", "/api/site-content", {
    headers: { ...admin(password), "Content-Type": "application/json" }, body,
  });
  check("save rejects malformed JSON (400)", (await save("{not json")).status === 400);
  check("save rejects content missing required sections (422)", (await save("{}")).status === 422);
  check("save rejects an array (422)", (await save("[]")).status === 422);
  check("save rejects oversized payloads (413)", (await save(JSON.stringify({ pad: "x".repeat(1_100_000) }))).status === 413);

  // Upload validation
  const upload = async (blob, name, folder = "hero") => {
    const fd = new FormData();
    if (blob) fd.append("file", blob, name);
    fd.append("folder", folder);
    return call("POST", "/api/upload", { headers: admin(password), body: fd });
  };
  check("upload rejects a missing file (400)", (await upload(null)).status === 400);
  check("upload rejects SVG (scriptable) (415)",
    (await upload(new Blob(["<svg onload=alert(1)>"], { type: "image/svg+xml" }), "x.svg")).status === 415);
  check("upload rejects HTML (415)",
    (await upload(new Blob(["<script>"], { type: "text/html" }), "x.html")).status === 415);
  const big = await upload(new Blob([new Uint8Array(11 * 1024 * 1024)], { type: "video/mp4" }), "big.mp4");
  check("upload rejects files over the 10 MB pass-through limit with a clear 413",
    big.status === 413 && /too large/i.test(big.json?.error ?? ""), `status ${big.status}`);

  if (mode === "dev") {
    const png = await upload(new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }), "ok.png", "../../etc");
    check("dev upload of a PNG succeeds without Supabase (data URL)",
      png.status === 200 && png.json?.url?.startsWith("data:image/png;base64,"), `status ${png.status}`);
  }
}

// ── Consultation proxy ────────────────────────────────────────────────────
if (mode !== "prod-admin") {
  // Runs only where API_URL is unset, so nothing is forwarded or stored.
  const r = await call("POST", "/api/consultation", {
    headers: { "Content-Type": "application/json" }, body: "{}",
  });
  check("consultation without API_URL returns 503 with a visitor-friendly message",
    r.status === 503 && r.json?.error === "SERVICE_UNAVAILABLE" && !/API_URL/.test(r.text), `status ${r.status}`);
}

// ── Removed routes ────────────────────────────────────────────────────────
check("removed /blog returns 410", (await call("GET", "/blog")).status === 410);

console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL ROUTE CHECKS PASSED");
process.exit(failures ? 1 : 0);
