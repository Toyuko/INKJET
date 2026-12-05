import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Tauri expects a fixed port and no browser auto-open.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  // pnpm can hoist multiple React copies; dedupe so react-dom sees one version.
  resolve: {
    dedupe: ["react", "react-dom"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
  server: {
    port: 1420,
    strictPort: true,
    // Cargo writes under src-tauri/target; watching those binaries causes EBUSY on Windows.
    watch: { ignored: ["**/src-tauri/**"] },
  },
  envPrefix: ["VITE_", "TAURI_ENV_"],
  build: { target: "es2022", sourcemap: false },
});
