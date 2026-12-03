const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { loadApp, startServer, fromProxy, validConsultation } = require("./helpers");

// API deployed without Supabase credentials.
const { app } = loadApp({ supabase: null });
let srv;
before(async () => { srv = await startServer(app); });
after(async () => { await srv.close(); });

test("missing Supabase config yields a clear 503 without exposing configuration", async () => {
  const res = await srv.request("POST", "/consultation", {
    body: validConsultation(),
    headers: fromProxy("203.0.113.50"),
  });
  assert.equal(res.status, 503);
  assert.equal(res.json.error, "SERVICE_UNAVAILABLE");
  assert.doesNotMatch(res.text, /SUPABASE|SERVICE_ROLE/);
});

test("diagnostic endpoint reports itself disabled when no token is configured", async () => {
  const res = await srv.request("GET", "/debug/email-test", { headers: { "x-email-test-token": "" } });
  assert.equal(res.status, 503);
});
