import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { BRAND } from "@ijp/shared";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.WEB_URL ?? BRAND.appUrl),
  title: { default: `${BRAND.name} — ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: "Order ink, register your ANSER printers, check printer status and get support — for INKJETPRINT customers in Australia.",
};

export const viewport: Viewport = { themeColor: BRAND.colours.black, width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-AU">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
