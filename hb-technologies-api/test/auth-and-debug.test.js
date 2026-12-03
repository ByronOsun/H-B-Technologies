const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const { loadApp, startServer, fromProxy } = require("./helpers");

const { app, supabase } = loadApp({ env: { EMAIL_TEST_TOKEN: "diag-token" } });
let srv;
before(async () => {
  supabase.state.rows.users.push({
    id: "user-1",
    email: "admin@example.com",
    password_hash: await bcrypt.hash("correct horse battery", 4),
  });
  srv = await startServer(app);
});
after(async () => { await srv.close(); });

const login = (ip, email, password) =>
  srv.request("POST", "/auth", { body: { email, password }, headers: fromProxy(ip) });

test("login issues a token only for valid credentials", async () => {
  const ok = await login("198.51.100.1", "admin@example.com", "correct horse battery");
  assert.equal(ok.status, 200);
  assert.equal(ok.json.tokenType, "Bearer");
  assert.ok(ok.json.accessToken);

  const wrongPassword = await login("198.51.100.1", "admin@example.com", "wrong password!!");
  const unknownUser = await login("198.51.100.1", "nobody@example.com", "whatever1234");
  for (const res of [wrongPassword, unknownUser]) {
    assert.equal(res.status, 401);
    assert.equal(res.json.message, "Invalid credentials.", "same message: no user enumeration");
  }
});

test("login database errors are not leaked", async () => {
  supabase.state.failSelect = { message: "permission denied for table users", code: "42501" };
  const res = await login("198.51.100.2", "admin@example.com", "correct horse battery");
  supabase.state.failSelect = null;
  assert.equal(res.status, 500);
  assert.doesNotMatch(res.text, /permission denied|42501/);
});

test("login is rate limited per visitor (brute-force protection)", async () => {
  const ip = "198.51.100.3";
  for (let i = 0; i < 10; i++) {
    assert.equal((await login(ip, "admin@example.com", `guess-number-${i}`)).status, 401);
  }
  const blocked = await login(ip, "admin@example.com", "correct horse battery");
  assert.equal(blocked.status, 429);
  assert.equal((await login("198.51.100.4", "admin@example.com", "correct horse battery")).status, 200);
});

test("diagnostic email endpoint requires the exact token", async () => {
  assert.equal((await srv.request("GET", "/debug/email-test")).status, 401);
  assert.equal(
    (await srv.request("GET", "/debug/email-test", { headers: { "x-email-test-token": "diag-tokeN" } })).status,
    401
  );
  const ok = await srv.request("GET", "/debug/email-test", { headers: { "x-email-test-token": "diag-token" } });
  assert.equal(ok.status, 200);
});
