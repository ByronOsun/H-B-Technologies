import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { isPublished, validateSiteContent, withDefaults } from "../src/lib/content-schema.ts";

const defaults = JSON.parse(readFileSync(new URL("../public/site-content.json", import.meta.url), "utf8"));
const clone = () => structuredClone(defaults);

test("the shipped default content is valid", () => {
  assert.deepEqual(validateSiteContent(defaults), []);
});

test("rejects non-objects and missing required sections", () => {
  assert.ok(validateSiteContent([]).length > 0);
  const errs = validateSiteContent({});
  for (const section of ["nav", "hero", "contact", "services_page", "about"]) {
    assert.ok(errs.some((e) => e.startsWith(section)), `expected an error for ${section}`);
  }
});

test("blocks script and protocol-relative links everywhere links are editable", () => {
  const c = clone();
  c.nav.links[0].href = "javascript:alert(1)";
  c.footer.service_links[0].href = "//evil.example";
  c.hero.slides[0].ctaPrimary.href = "data:text/html,<script>";
  const errs = validateSiteContent(c);
  assert.ok(errs.some((e) => e.startsWith("nav.links[0].href")));
  assert.ok(errs.some((e) => e.startsWith("footer.service_links[0].href")));
  assert.ok(errs.some((e) => e.startsWith("hero.slides[0].ctaPrimary.href")));
});

test("accepts internal, https, mailto and tel links", () => {
  const c = clone();
  c.nav.links = [
    { label: "A", href: "/about" },
    { label: "B", href: "https://example.com/x" },
    { label: "C", href: "mailto:hello@example.com" },
    { label: "D", href: "tel:+254700000000" },
    { label: "E", href: "#top" },
  ];
  assert.deepEqual(validateSiteContent(c), []);
});

test("validates contact details", () => {
  const c = clone();
  c.contact.email = "not-an-email";
  c.contact.phones = ["call me"];
  c.contact.whatsapp = "+254 700";
  c.contact.primary_phone = "x";
  const errs = validateSiteContent(c);
  for (const f of ["contact.email", "contact.phones[0]", "contact.whatsapp", "contact.primary_phone"]) {
    assert.ok(errs.some((e) => e.startsWith(f)), `expected an error for ${f}`);
  }
});

test("service slugs must be URL-safe and unique", () => {
  const c = clone();
  c.services_page.items[0].slug = "Web Dev";
  c.services_page.items[2].slug = c.services_page.items[1].slug;
  const errs = validateSiteContent(c);
  assert.ok(errs.some((e) => e.startsWith("services_page.items[0].slug")));
  assert.ok(errs.some((e) => e.startsWith("services_page.items[2].slug") && e.includes("another service")));
});

test("required text cannot be blank and long text is capped", () => {
  const c = clone();
  c.hero.slides[0].heading = "   ";
  c.seo.home.description = "x".repeat(400);
  const errs = validateSiteContent(c);
  assert.ok(errs.some((e) => e.startsWith("hero.slides[0].heading")));
  assert.ok(errs.some((e) => e.startsWith("seo.home.description")));
});

test("published flags must be booleans; images must be safe URLs", () => {
  const c = clone();
  c.services_page.items[0].published = "no";
  c.team.members[0].photo = "javascript:alert(1)";
  c.seo.about.image = "data:image/png;base64,AAAA";
  const errs = validateSiteContent(c);
  assert.ok(errs.some((e) => e.startsWith("services_page.items[0].published")));
  assert.ok(errs.some((e) => e.startsWith("team.members[0].photo")));
  assert.ok(errs.some((e) => e.startsWith("seo.about.image")));
});

test("isPublished treats a missing flag as published", () => {
  assert.equal(isPublished({}), true);
  assert.equal(isPublished({ published: true }), true);
  assert.equal(isPublished({ published: false }), false);
  assert.equal(isPublished(null), false);
});

test("withDefaults fills new sections without overriding stored values or lists", () => {
  const stored = {
    nav: { links: [{ label: "Only", href: "/x" }] },
    contact: { email: "stored@example.com", phones: ["+254 700 000 000"] },
  };
  const merged = withDefaults(stored, defaults);
  assert.equal(merged.contact.email, "stored@example.com");
  assert.deepEqual(merged.contact.phones, ["+254 700 000 000"]);
  assert.equal(merged.contact.primary_phone, defaults.contact.primary_phone);
  assert.equal(merged.contact.whatsapp, defaults.contact.whatsapp);
  assert.deepEqual(merged.nav.links, [{ label: "Only", href: "/x" }]);
  assert.equal(merged.nav.ctaLabel, defaults.nav.ctaLabel);
  assert.deepEqual(merged.footer, defaults.footer);
  assert.deepEqual(merged.seo, defaults.seo);
  // An emptied list stays empty (deletions are respected)
  assert.deepEqual(withDefaults({ stats: [] }, defaults).stats, []);
});

test("content saved before this change still validates after defaults are applied", () => {
  const legacy = clone();
  for (const k of ["footer", "contact_page", "book_page", "seo"]) delete legacy[k];
  delete legacy.contact.primary_phone;
  delete legacy.contact.whatsapp;
  assert.deepEqual(validateSiteContent(legacy), []);
  assert.deepEqual(validateSiteContent(withDefaults(legacy, defaults)), []);
});
