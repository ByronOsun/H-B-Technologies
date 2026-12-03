const crypto = require("crypto");
const { ipKeyGenerator } = require("express-rate-limit");

/**
 * Constant-time string comparison for shared secrets and tokens.
 * Hashing first gives equal-length buffers, so length is not leaked.
 */
function secretsMatch(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string" || !expected) {
    return false;
  }
  const a = crypto.createHash("sha256").update(provided, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

/** True when the request comes from our own Next.js server (shared secret). */
function isInternalRequest(req) {
  return secretsMatch(req.headers["x-internal-secret"], process.env.INTERNAL_API_SECRET);
}

const IP_PATTERN = /^[0-9a-fA-F:.]{2,45}$/;

/**
 * The originating visitor's IP.
 *
 * Website submissions reach this API through the Next.js server, so `req.ip`
 * is that server's address. The proxy forwards the visitor's address in
 * X-Client-IP; it is trusted only alongside a valid X-Internal-Secret so
 * other callers cannot spoof it.
 */
function getClientIp(req) {
  if (isInternalRequest(req)) {
    const forwarded = String(req.headers["x-client-ip"] || "").trim();
    if (IP_PATTERN.test(forwarded)) return forwarded;
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

/** Rate-limit key: the visitor IP, with IPv6 collapsed to its /56 subnet. */
function clientIpKey(req) {
  return ipKeyGenerator(getClientIp(req));
}

module.exports = { secretsMatch, isInternalRequest, getClientIp, clientIpKey };
