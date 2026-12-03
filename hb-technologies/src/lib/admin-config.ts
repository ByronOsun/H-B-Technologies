/**
 * Admin settings shared by runtime code and environment validation.
 * Keep this module dependency-free: env-validation is loaded by
 * instrumentation, which is also compiled for the edge runtime.
 */
export const MIN_ADMIN_PASSWORD_LENGTH = 12;
