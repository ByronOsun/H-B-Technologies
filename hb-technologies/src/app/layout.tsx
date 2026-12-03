import type { Metadata, Viewport } from "next";
import { Inter, Rajdhani } from "next/font/google";
import "./globals.css";
import { FloatingWhatsAppButton } from "@/components/FloatingWhatsAppButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ScrollProgress from "@/components/ScrollProgress";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";
import { CookieConsent } from "@/components/CookieConsent";
import { HideOnLanding } from "@/components/RouteChrome";
import { siteConfig } from "@/lib/site";
import { loadSiteContent } from "@/lib/content";
import { buildOrganizationJsonLd, buildSchemaGraph, buildWebsiteJsonLd, createRootMetadata } from "@/lib/seo";

export const metadata: Metadata = createRootMetadata();

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
  themeColor: "#080102",
};

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-rajdhani",
});

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const siteContent = await loadSiteContent();
  return (
    <html lang={siteConfig.language} className={`${inter.variable} ${rajdhani.variable}`}>
      {/* Browser extensions (e.g. Grammarly) inject attributes on <body> before
          hydration; this ignores attribute diffs on this element only. */}
      <body suppressHydrationWarning>
        <AnalyticsProvider>
          <a className="skipLink" href="#main-content">
            Skip to content
          </a>
          <HideOnLanding>
            <ScrollProgress />
            <SiteHeader nav={siteContent.nav} />
          </HideOnLanding>
          <main id="main-content" className="main">
            {children}
          </main>
          {/* The landing page carries its own header, contacts and navigation */}
          <HideOnLanding>
            <SiteFooter content={siteContent} />
            <FloatingWhatsAppButton number={siteContent.contact.whatsapp} />
          </HideOnLanding>
          <CookieConsent />

          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(buildSchemaGraph([buildOrganizationJsonLd(), buildWebsiteJsonLd()])),
            }}
          />
        </AnalyticsProvider>
      </body>
    </html>
  );
}
