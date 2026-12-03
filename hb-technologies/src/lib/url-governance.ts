export const SERVICE_REDIRECTS: Record<string, string> = {};

export const TEMPORARY_REDIRECTS = [
  {
    source: "/consultation",
    destination: "/book-consultation",
    statusCode: 301,
  },
] as const;

export function getCanonicalServiceSlug(slug: string) {
  return SERVICE_REDIRECTS[slug] ?? slug;
}

export function cleanPathname(pathname: string) {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const collapsed = path.replace(/\/{2,}/g, "/");
  if (collapsed === "/") return "/";
  return collapsed.replace(/\/+$/g, "");
}

export function shouldCleanPathname(pathname: string) {
  return pathname !== cleanPathname(pathname) || pathname !== pathname.toLowerCase();
}

export function getCleanPathname(pathname: string) {
  return cleanPathname(pathname).toLowerCase();
}

/** Sections permanently removed from the site; served as 410 Gone. */
export const REMOVED_ROUTE_PREFIXES = ["/blog"] as const;

export function isRemovedRoute(pathname: string) {
  const path = cleanPathname(pathname).toLowerCase();
  return REMOVED_ROUTE_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}
