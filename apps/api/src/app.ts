import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { PricingRuleError } from "@ijp/shared";
import { auth } from "./auth";
import { env } from "./env";
import { loadActor, type AppEnv } from "./lib/context";
import { accountRoutes } from "./routes/account";
import { adminRoutes } from "./routes/admin";
import { adminV31Routes, agentV31Routes } from "./routes/agent-v31";
import { growthRoutes } from "./routes/growth";
import { adminV33Routes, v33Routes } from "./routes/v33";
import { agentRoutes } from "./routes/agents";
import { consoleRoutes, gatewayRoutes } from "./routes/console";
import { libraryRoutes } from "./routes/library";
import { printerRoutes } from "./routes/printers";
import { publicRoutes } from "./routes/public";
import { salesRoutes } from "./routes/sales";
import { softwareRoutes } from "./routes/software";
import { teamRoutes } from "./routes/team";
import { webhookRoutes } from "./routes/webhooks";

export const app = new Hono<AppEnv>();

app.use("*", logger());
app.use("*", secureHeaders());
app.use(
  "*",
  cors({
    origin: (origin) => {
      // Non-browser / same-origin rewrite proxies may omit Origin.
      if (!origin) return env.WEB_URL;
      const allowed = [
        env.WEB_URL,
        // Tauri 2 desktop (dev Vite + packaged webview hosts)
        "http://localhost:1420",
        "https://localhost:1420",
        "tauri://localhost",
        "http://tauri.localhost",
        "https://tauri.localhost",
        "http://ipc.localhost",
        ...env.TRUSTED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean),
      ];
      return allowed.includes(origin) ? origin : null;
    },
    credentials: true,
    allowHeaders: ["content-type", "authorization", "x-business-id"],
    // Desktop reads the Better Auth bearer token from this response header.
    exposeHeaders: ["set-auth-token"],
  }),
);

app.get("/health", (c) => c.json({ ok: true, version: "3.0.0" }));

// Better Auth (sign up, sign in, email verification, password reset, 2FA, Expo)
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// Site Gateways authenticate with their own token, not a user session.
app.route("/v1/gateway", gatewayRoutes);

// Webhooks verify their own signatures.
app.use("/integrations/*", loadActor);
app.route("/", webhookRoutes);

app.use("/v1/*", loadActor);
app.route("/v1", publicRoutes);
app.route("/v1", accountRoutes);
app.route("/v1", salesRoutes);
app.route("/v1", printerRoutes);
app.route("/v1", consoleRoutes);
app.route("/v1", softwareRoutes);
app.route("/v1", libraryRoutes);
app.route("/v1", teamRoutes);
app.route("/v1", agentRoutes);
app.route("/v1", agentV31Routes);
app.route("/v1", growthRoutes);
app.route("/v1", v33Routes);
app.route("/v1/admin", adminRoutes);
app.route("/v1/admin", adminV31Routes);
app.route("/v1/admin", adminV33Routes);

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ message: err.message, ...(typeof err.cause === "string" ? { code: err.cause } : {}) }, err.status);
  if (err instanceof PricingRuleError) return c.json({ message: err.message, code: err.code }, 400);
  console.error(err);
  return c.json({ message: "Something went wrong. Call us on 0402 028 140 if it keeps happening." }, 500);
});

app.notFound((c) => c.json({ message: "Not found" }, 404));
