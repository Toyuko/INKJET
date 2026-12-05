import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/api";
import { App } from "./App";
import "./styles.css";

// Links open in the person's browser (or phone/mail app), never inside the app window.
document.addEventListener("click", (e) => {
  const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || !/^(https?:|tel:|mailto:)/.test(a.href) || a.href.startsWith(location.origin)) return;
  e.preventDefault();
  void import("@tauri-apps/plugin-opener")
    .then(({ openUrl }) => openUrl(a.href))
    .catch(() => {
      window.open(a.href, "_blank", "noopener,noreferrer");
    });
});

const root = document.getElementById("root");
if (!root) {
  document.body.textContent = "INKJETPRINT failed to start (missing #root).";
} else {
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  );
}
