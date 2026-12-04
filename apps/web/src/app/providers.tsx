"use client";
import { useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/lib/api";

export function Providers({ children }: { children: ReactNode }) {
  const [qc] = useState(makeQueryClient);
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}
