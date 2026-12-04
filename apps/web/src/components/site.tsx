import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND, CONTACT } from "@ijp/shared";
import { APP_LINKS } from "@/lib/server";

export function Logo() {
  return (
    <Link href="/" className="logo">
      INKJET<span>PRINT</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="topbar">
      <div className="in">
        <Logo />
        <nav>
          <a className="hide-sm" href={BRAND.website}>inkjetprint.com.au</a>
          <a className="hide-sm" href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a>
          <Link href="/sign-in" className="btn primary sm">Sign in</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap row between">
        <span>
          {BRAND.legalName} · ABN {BRAND.abn} · {BRAND.address}
        </span>
        <span>
          <a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a> · <a href={`mailto:${CONTACT.salesEmail}`}>{CONTACT.salesEmail}</a>
        </span>
      </div>
    </footer>
  );
}

export function StoreButtons({ desktop = true }: { desktop?: boolean }) {
  return (
    <div className="stores">
      <a className="store" href={APP_LINKS.ios}><small>Download on the</small><b>App Store</b></a>
      <a className="store" href={APP_LINKS.android}><small>Get it on</small><b>Google Play</b></a>
      {desktop && <a className="store" href={APP_LINKS.windows}><small>Desktop app for</small><b>Windows</b></a>}
      {desktop && <a className="store" href={APP_LINKS.mac}><small>Desktop app for</small><b>macOS</b></a>}
    </div>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
