import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

/**
 * Shared admin authentication for the /admin editor's API routes.
 *
 * The editor authenticates with a single shared password sent in the
 * `x-admin-password` header. Production must set ADMIN_PASSWORD: when it is
 * missing, admin routes are disabled instead of falling back to a guessable
 * default. A development-only default keeps local editing convenient.
 */

export const ADMIN_PASSWORD_HEADER = "x-admin-password";
const DEV_DEFAULT_PASSWORD = "vizia-admin";

function isProduction() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
}

/** The configured admin password, or null when admin access is disabled. */
export function getAdminPassword(): string | null {
  const configured = process.env.ADMIN_PASSWORD;
  if (configured) return configured;
  return isProduction() ? null : DEV_DEFAULT_PASSWORD;
}

/** Constant-time comparison (hashing first equalises lengths). */
export function passwordsMatch(provided: string, expected: string): boolean {
  const a = createHash("sha256").update(provided, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

/**
 * Returns an error response when the request is not an authorised admin
 * request, or null when it may proceed.
 */
export function requireAdmin(req: Request): NextResponse | null {
  const expected = getAdminPassword();
  if (!expected) {
    return NextResponse.json(
      { error: "ADMIN_DISABLED", message: "Admin access is not configured on this deployment." },
      { status: 503 }
    );
  }

  const provided = req.headers.get(ADMIN_PASSWORD_HEADER);
  if (!provided || !passwordsMatch(provided, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}
