const { test } = require("node:test");
const assert = require("node:assert/strict");

process.env.INTERNAL_API_SECRET = "s3cret";
const { secretsMatch, getClientIp, isInternalRequest } = require("../src/utils/clientIp");

const req = (headers, ip = "10.1.1.1") => ({ headers, ip });

test("secretsMatch compares exactly and rejects empty expectations", () => {
  assert.equal(secretsMatch("s3cret", "s3cret"), true);
  assert.equal(secretsMatch("s3cre", "s3cret"), false);
  assert.equal(secretsMatch("", ""), false);
  assert.equal(secretsMatch(undefined, "s3cret"), false);
});

test("forwarded IP is trusted only with the internal secret", () => {
  assert.equal(getClientIp(req({ "x-internal-secret": "s3cret", "x-client-ip": "203.0.113.7" })), "203.0.113.7");
  assert.equal(getClientIp(req({ "x-client-ip": "203.0.113.7" })), "10.1.1.1");
  assert.equal(getClientIp(req({ "x-internal-secret": "nope", "x-client-ip": "203.0.113.7" })), "10.1.1.1");
});

test("malformed forwarded values fall back to the socket IP", () => {
  const h = (v) => req({ "x-internal-secret": "s3cret", "x-client-ip": v });
  assert.equal(getClientIp(h("not an ip; DROP TABLE")), "10.1.1.1");
  assert.equal(getClientIp(h("2001:db8::1")), "2001:db8::1");
});

test("internal detection fails closed when no secret is configured", () => {
  const saved = process.env.INTERNAL_API_SECRET;
  delete process.env.INTERNAL_API_SECRET;
  assert.equal(isInternalRequest(req({ "x-internal-secret": "" })), false);
  assert.equal(isInternalRequest(req({ "x-internal-secret": "anything" })), false);
  process.env.INTERNAL_API_SECRET = saved;
});
