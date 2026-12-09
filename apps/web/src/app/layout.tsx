import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { BRAND } from "@ijp/shared";
import { SITE_URL } from "@/lib/site-url";
import { Providers } from "./providers";
import "./globals.css";

const DESCRIPTION =
  "Order ink, register your ANSER printers, check printer status and get support — for INKJETPRINT customers in Australia. Sign in for your account price; public pages never show prices.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND.name} — ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: DESCRIPTION,
  applicationName: BRAND.name,
  authors: [{ name: BRAND.legalName }],
  openGraph: {
    type: "website",
    locale: "en_AU",
    url: SITE_URL,
    siteName: BRAND.name,
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: DESCRIPTION,
    images: [{ url: "/catalogue/brand/hero-banner.png", width: 1200, height: 628, alt: BRAND.name }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: DESCRIPTION,
    images: ["/catalogue/brand/hero-banner.png"],
  },
  // Preview / local / staging: never index as the official website.
  robots:
    process.env.VERCEL_ENV === "production"
      ? { index: true, follow: true }
      : { index: false, follow: false, nocache: true },
  // No site-wide canonical: a root "/" canonical is inherited by every page that doesn't set its own,
  // telling search engines those pages duplicate the homepage. Each public page sets its own.
};

export const viewport: Viewport = { themeColor: BRAND.colours.black, width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-AU">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
