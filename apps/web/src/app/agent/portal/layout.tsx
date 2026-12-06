import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AgentShell } from "@/components/PortalShell";

export const metadata: Metadata = {
  title: "Agent portal",
  description: "Your INKJETPRINT agent leads, commission, allocations, pins and website kit.",
  robots: { index: false, follow: false },
};

export default function AgentPortalLayout({ children }: { children: ReactNode }) {
  return <AgentShell>{children}</AgentShell>;
}
