/* global fetch -- built into Node 18+ */
/**
 * Test helpers: boot the real Express app with an in-memory Supabase double
 * and stubbed notification senders, so tests never touch a live database,
 * SMTP server or WhatsApp API.
 */
const path = require("path");

const SRC = path.join(__dirname, "..", "src");

/**
 * Minimal stand-in for the supabase-js query builder. Records every call so
 * tests can assert on the exact queries the app issued.
 */
function createFakeSupabase() {
  const state = {
    calls: [],
    rows: { consultations: [], users: [], audit_logs: [] },
    failInsert: null, // set to { message, code } to make the next consultations insert fail
    failSelect: null, // set to { message, code } to make users lookups fail
    nextId: 1,
  };

  function builder(table) {
    const q = { table, op: "select", filters: [], payload: null, single: false };
    state.calls.push(q);

    const resolve = () => {
      if (q.op === "insert") {
        if (table === "consultations" && state.failInsert) {
          const error = state.failInsert;
          state.failInsert = null;
          return { data: null, error };
        }
        const row = { id: `00000000-0000-4000-8000-${String(state.nextId++).padStart(12, "0")}`, ...q.payload };
        state.rows[table] = state.rows[table] || [];
        state.rows[table].push(row);
        return { data: q.single ? { id: row.id } : [row], error: null };
      }
      if (q.op === "update") {
        const matches = (state.rows[table] || []).filter((r) =>
          q.filters.every(([col, val]) => r[col] === val)
        );
        matches.forEach((r) => Object.assign(r, q.payload));
        return { data: null, error: null };
      }
      if (table === "users" && state.failSelect) {
        return { data: null, error: state.failSelect };
      }
      const found = (state.rows[table] || []).filter((r) =>
        q.filters.every(([col, val]) => r[col] === val)
      );
      return { data: q.single ? found[0] ?? null : found, error: null };
    };

    const api = {
      insert(payload) { q.op = "insert"; q.payload = payload; return api; },
      update(payload) { q.op = "update"; q.payload = payload; return api; },
      select() { return api; },
      eq(col, val) { q.filters.push([col, val]); return api; },
      is(col, val) { q.filters.push([col, val]); return api; },
      single() { q.single = true; return api; },
      maybeSingle() { q.single = true; return api; },
      then(onOk, onErr) { return Promise.resolve(resolve()).then(onOk, onErr); },
    };
    return api;
  }

  return { client: { from: builder }, state };
}

/**
 * Load the app with test doubles. Must run before anything requires the app,
 * so each test file (its own process under `node --test`) calls this once.
 */
function loadApp({ supabase = createFakeSupabase(), env = {} } = {}) {
  Object.assign(process.env, {
    NODE_ENV: "test",
    JWT_SECRET: "test-secret-that-is-long-enough-123456",
    CORS_ORIGINS: "https://vizia.co.ke",
    INTERNAL_API_SECRET: "internal-test-secret",
    CONSULTATION_RATE_LIMIT_MAX: "3",
    ...env,
  });

  const notifications = { email: [], whatsapp: [] };
  const stub = (file, exports) => {
    const id = require.resolve(path.join(SRC, file));
    require.cache[id] = { id, filename: id, loaded: true, exports };
  };

  stub("config/supabase.js", { supabaseAdmin: supabase ? supabase.client : null });
  stub("config/email.js", {
    sendConsultationEmail: async (c) => {
      notifications.email.push(c);
      return { sent: true, messageId: "test-message" };
    },
    sendDiagnosticEmail: async () => ({ sent: true, messageId: "diag" }),
  });
  stub("config/whatsapp.js", {
    sendConsultationWhatsAppNotification: async (c) => {
      notifications.whatsapp.push(c);
      return { sent: false, skipped: true };
    },
  });

  const { app } = require(path.join(SRC, "app.js"));
  return { app, supabase, notifications };
}

/** Start the app on an ephemeral port and return a tiny fetch wrapper. */
async function startServer(app) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function request(method, url, { body, headers = {} } = {}) {
    const res = await fetch(base + url, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, json, text, headers: res.headers };
  }

  return { request, close: () => new Promise((r) => server.close(r)) };
}

/** Headers the Next.js proxy sends for a given visitor IP. */
function fromProxy(ip) {
  return { "X-Internal-Secret": "internal-test-secret", "X-Client-IP": ip };
}

/** Let fire-and-forget promises (notifications, status updates) settle. */
const flush = () => new Promise((r) => setTimeout(r, 50));

const validConsultation = (overrides = {}) => ({
  name: "Test Visitor",
  email: "visitor@example.com",
  phone: "+254700000000",
  company: "Example Ltd",
  service: "Web Development",
  message: "We would like a quote for a new website.",
  source: "contact",
  ...overrides,
});

module.exports = { createFakeSupabase, loadApp, startServer, fromProxy, flush, validConsultation };
