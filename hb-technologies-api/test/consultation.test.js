const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { loadApp, startServer, fromProxy, flush, validConsultation } = require("./helpers");

const { app, supabase, notifications } = loadApp();
let srv;
before(async () => { srv = await startServer(app); });
after(async () => { await srv.close(); });

const consultationRows = () => supabase.state.rows.consultations;

test("GET /health responds and unknown routes return JSON 404", async () => {
  const health = await srv.request("GET", "/health");
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);

  const missing = await srv.request("GET", "/nope");
  assert.equal(missing.status, 404);
  assert.equal(missing.json.error, "NOT_FOUND");
});

test("rejects invalid submissions with field-level errors and stores nothing", async () => {
  const before = consultationRows().length;
  const cases = [
    [{}, ["body.name", "body.email", "body.service", "body.message"]],
    [validConsultation({ email: "not-an-email" }), ["body.email"]],
    [validConsultation({ message: "<script>alert(1)</script>" }), ["body.message"]],
    [validConsultation({ source: "elsewhere" }), ["body.source"]],
    [validConsultation({ name: "x".repeat(121) }), ["body.name"]],
  ];
  // One IP per case: the rate limiter runs before validation.
  for (const [i, [body, fields]] of cases.entries()) {
    const res = await srv.request("POST", "/consultation", { body, headers: fromProxy(`10.0.0.${i + 1}`) });
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(res.json.error, "VALIDATION_ERROR");
    for (const f of fields) {
      assert.ok(res.json.errors.some((e) => e.field === f), `expected error on ${f}`);
    }
  }
  assert.equal(consultationRows().length, before);
});

test("valid submission is stored with mapped columns and the visitor IP", async () => {
  const res = await srv.request("POST", "/consultation", {
    body: validConsultation({ email: "first@example.com", source: "book-consultation" }),
    headers: fromProxy("203.0.113.10"),
  });
  assert.equal(res.status, 201);
  assert.equal(res.json.ok, true);

  const row = consultationRows().find((r) => r.email === "first@example.com");
  assert.ok(row, "row inserted");
  assert.equal(row.full_name, "Test Visitor");
  assert.equal(row.service_interest, "Web Development");
  assert.equal(row.source, "book-consultation");
  assert.equal(row.status, "new");
  assert.equal(row.ip_address, "203.0.113.10", "visitor IP from trusted proxy header");

  await flush();
  assert.ok(notifications.email.some((c) => c.email === "first@example.com"), "email notification sent");
  assert.equal(row.email_sent, true, "email status recorded on the row");
});

test("email status update targets only the new row (by id), not every row for that email", async () => {
  // An older, never-notified request from the same address.
  consultationRows().push({ id: "older-row", email: "repeat@example.com", email_sent: false });

  const res = await srv.request("POST", "/consultation", {
    body: validConsultation({ email: "repeat@example.com" }),
    headers: fromProxy("203.0.113.20"),
  });
  assert.equal(res.status, 201);
  await flush();

  const older = consultationRows().find((r) => r.id === "older-row");
  assert.equal(older.email_sent, false, "older row untouched");

  const updates = supabase.state.calls.filter((c) => c.table === "consultations" && c.op === "update");
  const last = updates[updates.length - 1];
  assert.deepEqual(last.filters.map(([col]) => col), ["id"], "update filtered by id only");
});

test("X-Client-IP is ignored without the internal secret (no spoofing)", async () => {
  const res = await srv.request("POST", "/consultation", {
    body: validConsultation({ email: "spoof@example.com" }),
    headers: { "X-Client-IP": "198.51.100.99", "X-Internal-Secret": "wrong" },
  });
  assert.equal(res.status, 201);
  const row = consultationRows().find((r) => r.email === "spoof@example.com");
  assert.notEqual(row.ip_address, "198.51.100.99");
});

test("duplicate submissions are blocked per visitor, not across visitors", async () => {
  const body = validConsultation({ email: "dup@example.com" });
  const first = await srv.request("POST", "/consultation", { body, headers: fromProxy("203.0.113.30") });
  assert.equal(first.status, 201);

  const again = await srv.request("POST", "/consultation", { body, headers: fromProxy("203.0.113.30") });
  assert.equal(again.status, 429);
  assert.equal(again.json.error, "DUPLICATE_SUBMISSION");

  const otherVisitor = await srv.request("POST", "/consultation", { body, headers: fromProxy("203.0.113.31") });
  assert.equal(otherVisitor.status, 201);
});

test("database failure returns a generic error and does not block a retry", async () => {
  supabase.state.failInsert = { message: 'relation "consultations" secret detail', code: "42P01" };
  const body = validConsultation({ email: "retry@example.com" });

  const failed = await srv.request("POST", "/consultation", { body, headers: fromProxy("203.0.113.40") });
  assert.equal(failed.status, 500);
  assert.equal(failed.json.error, "SUBMISSION_FAILED");
  assert.doesNotMatch(failed.text, /secret detail|42P01|relation/, "no database internals leaked");

  const retried = await srv.request("POST", "/consultation", { body, headers: fromProxy("203.0.113.40") });
  assert.equal(retried.status, 201, "retry after a failure is not treated as a duplicate");
});

test("consultation rate limit applies per visitor IP behind the proxy", async () => {
  const send = (ip, n) =>
    srv.request("POST", "/consultation", {
      body: validConsultation({ email: `rl-${ip}-${n}@example.com` }),
      headers: fromProxy(ip),
    });

  // CONSULTATION_RATE_LIMIT_MAX=3 in tests
  for (let i = 0; i < 3; i++) assert.equal((await send("192.0.2.1", i)).status, 201);
  const blocked = await send("192.0.2.1", 99);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.json.code, "RATE_LIMIT_EXCEEDED");

  // A different visitor through the same proxy is unaffected.
  assert.equal((await send("192.0.2.2", 0)).status, 201);
});
