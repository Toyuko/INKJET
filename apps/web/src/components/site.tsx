import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND, CONTACT } from "@ijp/shared";
import { APP_LINKS } from "@/lib/server";

const NAV = [
  { href: "/products", label: "Products" },
  { href: "/services", label: "Services" },
  { href: "/downloads", label: "Downloads" },
  { href: "/support", label: "Support" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export function Logo() {
  return (
    <Link href="/" className="logo logo-mark">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/catalogue/brand/logo-dark-official.png" alt="INKJETPRINT" width={168} height={36} />
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="topbar">
      <div className="in">
        <Logo />
        <nav aria-label="Primary">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="hide-sm">
              {item.label}
            </Link>
          ))}
          <a className="hide-sm" href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a>
          <Link href="/sign-in" className="btn primary sm">Sign in</Link>
        </nav>
      </div>
      <div className="topbar-mobile wrap">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href}>{item.label}</Link>
        ))}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="footer site-footer">
      <div className="wrap footer-grid">
        <div>
          <div className="logo logo-mark" style={{ marginBottom: 10 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/catalogue/brand/logo-dark-official.png" alt="INKJETPRINT" width={168} height={36} />
          </div>
          <p className="small" style={{ margin: "0 0 8px", maxWidth: 320 }}>
            Coding and marking for Australian manufacturers — ANSER printers, ink, end-of-line equipment and support.
          </p>
          <p className="small" style={{ margin: 0 }}>
            {BRAND.legalName}<br />
            ABN {BRAND.abn}<br />
            {BRAND.address}
          </p>
        </div>
        <div>
          <h3>Explore</h3>
          <ul className="footer-links">
            {NAV.map((item) => (
              <li key={item.href}><Link href={item.href}>{item.label}</Link></li>
            ))}
            <li><Link href="/agent">Become an agent</Link></li>
          </ul>
        </div>
        <div>
          <h3>Account</h3>
          <ul className="footer-links">
            <li><Link href="/sign-in">Sign in</Link></li>
            <li><Link href="/register">Register</Link></li>
            <li><Link href="/account">Customer portal</Link></li>
            <li><a href={BRAND.website}>inkjetprint.com.au</a></li>
            <li><Link href="/privacy">Privacy</Link></li>
            <li><Link href="/terms">Terms</Link></li>
          </ul>
        </div>
        <div>
          <h3>Contact</h3>
          <ul className="footer-links">
            <li><a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a></li>
            <li><a href={`mailto:${CONTACT.salesEmail}`}>{CONTACT.salesEmail}</a></li>
            <li><a href={CONTACT.whatsapp}>WhatsApp</a></li>
            <li>Line stopped? Call us.</li>
          </ul>
        </div>
      </div>
      <div className="wrap footer-base">
        <span>© {new Date().getFullYear()} {BRAND.legalName}. {BRAND.tagline}</span>
        <span className="small">Prices are never shown on public pages — sign in for your account price.</span>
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
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}

export function PageHero({
  eyebrow,
  title,
  lead,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: string;
  actions?: ReactNode;
}) {
  return (
    <section className="page-hero">
      <div className="wrap">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {lead ? <p className="lead">{lead}</p> : null}
        {actions ? <div className="row" style={{ marginTop: 22 }}>{actions}</div> : null}
      </div>
    </section>
  );
}

export function CtaBand({
  title,
  lead,
  primary,
  secondary,
}: {
  title: string;
  lead: string;
  primary: ReactNode;
  secondary?: ReactNode;
}) {
  return (
    <section className="section cta-band">
      <div className="wrap row between" style={{ alignItems: "center", gap: 24 }}>
        <div>
          <h2 style={{ margin: "0 0 8px" }}>{title}</h2>
          <p className="lead" style={{ margin: 0 }}>{lead}</p>
        </div>
        <div className="row">
          {primary}
          {secondary}
        </div>
      </div>
    </section>
  );
}
