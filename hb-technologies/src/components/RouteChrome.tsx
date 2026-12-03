"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Routes that render their own full-viewport chrome (header, contacts, nav). */
const LANDING_ROUTES = new Set(["/"]);

/** Renders the site-wide chrome everywhere except on the landing page. */
export function HideOnLanding({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname && LANDING_ROUTES.has(pathname)) return null;
  return <>{children}</>;
}
