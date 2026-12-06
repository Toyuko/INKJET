import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountShell } from "@/components/PortalShell";

export const metadata: Metadata = {
  title: "Your account",
  description: "Your INKJETPRINT quotes, printers and rewards.",
  robots: { index: false, follow: false },
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
