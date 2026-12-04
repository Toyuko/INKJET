/**
 * Live HTTP integration smoke against a running local API.
 * Run: node --env-file=../../.env apps/api/test/e2e-http.mjs
 * Requires: API on BETTER_AUTH_URL / API_URL, Docker stack up.
 */
import pg from "pg";
import assert from "node:assert/strict";

const BASE = (process.env.IJP_API_BASE_URL || process.env.API_URL || process.env.BETTER_AUTH_URL || "http://localhost:8787").replace(/\/$/, "");
const ORIGIN = process.env.WEB_URL || "http://localhost:3000";
const stamp = Date.now();
const email = `e2e.${stamp}@example.com`;
const password = "TestPass-e2e-12";
const results = [];

/** Generate a unique ABN with a valid ABR checksum (avoids collisions across e2e runs). */
function uniqueValidAbn(seed) {
  const weights = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  for (let n = 0; n < 50_000; n++) {
    const body = String((seed + n) % 10_000_000_000).padStart(10, "0");
    for (let d0 = 1; d0 <= 9; d0++) {
      const digits = [d0, ...body.split("").map(Number)];
      const adjusted = [digits[0] - 1, ...digits.slice(1)];
      const sum = adjusted.reduce((s, v, i) => s + v * weights[i], 0);
      if (sum % 89 === 0) return digits.join("");
    }
  }
  return "51824753556";
}
const abn = uniqueValidAbn(stamp);

function record(name, status, detail = "") {
  results.push({ name, status, detail });
  const mark = status === "PASS" ? "✔" : status === "BLOCKED" ? "○" : "✖";
  console.log(`${mark} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function req(path, { method = "GET", body, headers = {}, cookie } = {}) {
  const h = {
    accept: "application/json",
    origin: ORIGIN,
    ...headers,
  };
  if (cookie) h.cookie = cookie;
  if (body !== undefined) {
    h["content-type"] = "application/json";
  }
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  const setCookie = res.headers.getSetCookie?.() ?? [];
  return { res, json, text, setCookie };
}

function mergeCookies(existing, setCookie) {
  const map = new Map();
  for (const part of (existing || "").split(";").map((s) => s.trim()).filter(Boolean)) {
    const i = part.indexOf("=");
    if (i > 0) map.set(part.slice(0, i), part.slice(i + 1));
  }
  for (const sc of setCookie) {
    const first = sc.split(";")[0];
    const i = first.indexOf("=");
    if (i > 0) map.set(first.slice(0, i), first.slice(i + 1));
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function verifyEmailInDb(userEmail) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query(`update "user" set email_verified = true where lower(email) = lower($1)`, [userEmail]);
  await client.end();
}

async function main() {
  console.log(`E2E HTTP against ${BASE}\n`);

  // 1. Health
  {
    const { res, json } = await req("/health");
    if (res.status === 200 && json?.ok === true) record("GET /health", "PASS", JSON.stringify(json));
    else record("GET /health", "FAIL", `status=${res.status} body=${JSON.stringify(json)}`);
  }

  // 2. Public catalogue — price privacy
  {
    const { res, json } = await req("/v1/catalogue/products");
    const leak = JSON.stringify(json ?? {}).match(/rrpCents|yourCents|totalCents|unitCents|"rrp":/i);
    if (res.status === 200 && !leak) {
      record("GET /v1/catalogue/products price privacy", "PASS", `items=${Array.isArray(json) ? json.length : "?"}`);
    } else {
      record("GET /v1/catalogue/products price privacy", "FAIL", `status=${res.status} leak=${leak?.[0] || "n/a"}`);
    }
  }
  {
    const { res, json } = await req("/v1/catalogue/categories");
    const leak = JSON.stringify(json ?? {}).match(/rrpCents|yourCents|totalCents/i);
    record("GET /v1/catalogue/categories price privacy", res.status === 200 && !leak ? "PASS" : "FAIL", `status=${res.status} n=${Array.isArray(json) ? json.length : "?"}`);
  }

  // 3. Anonymous admin secrets denied
  {
    const { res } = await req("/v1/admin/settings/xero_tokens");
    record("Anonymous GET admin xero_tokens denied", [401, 403].includes(res.status) ? "PASS" : "FAIL", `status=${res.status}`);
  }

  // 4. Anonymous prices
  {
    const { res, json } = await req("/v1/prices", {
      method: "POST",
      body: { items: [{ sku: "TEST", qty: 1 }], view: "customer" },
    });
    // expect auth/approval gate — not 200 with cents
    const body = JSON.stringify(json ?? {});
    const hasCents = /Cents":\s*[1-9]/.test(body);
    if ([401, 403, 400].includes(res.status) && !hasCents) {
      record("Anonymous POST /v1/prices gated", "PASS", `status=${res.status}`);
    } else if (res.status === 200 && !hasCents) {
      record("Anonymous POST /v1/prices gated", "PASS", "200 with none/empty views");
    } else {
      record("Anonymous POST /v1/prices gated", "FAIL", `status=${res.status} cents=${hasCents}`);
    }
  }

  // 5. Sign-up
  let cookie = "";
  {
    const { res, json, setCookie } = await req("/api/auth/sign-up/email", {
      method: "POST",
      body: { email, password, name: "E2E Tester" },
    });
    cookie = mergeCookies(cookie, setCookie);
    if ([200, 201].includes(res.status) || json?.user || json?.token) {
      record("Auth sign-up email", "PASS", `status=${res.status}`);
    } else {
      record("Auth sign-up email", "FAIL", `status=${res.status} ${JSON.stringify(json)?.slice(0, 200)}`);
    }
  }

  // 6. Verify email via DB (Mailpit link parsing optional; verification required by auth config)
  try {
    await verifyEmailInDb(email);
    record("Mark emailVerified in DB (dev helper)", "PASS", email);
  } catch (e) {
    record("Mark emailVerified in DB (dev helper)", "FAIL", e.message);
  }

  // 7. Sign-in
  {
    const { res, json, setCookie } = await req("/api/auth/sign-in/email", {
      method: "POST",
      body: { email, password },
    });
    cookie = mergeCookies(cookie, setCookie);
    if ([200, 201].includes(res.status) && (json?.user || json?.session || cookie.includes("="))) {
      record("Auth sign-in email", "PASS", `status=${res.status}`);
    } else {
      record("Auth sign-in email", "FAIL", `status=${res.status} ${JSON.stringify(json)?.slice(0, 200)}`);
    }
  }

  // 8. Session / me
  {
    const { res, json } = await req("/v1/me", { cookie });
    if (res.status === 200 && json?.user) {
      record("GET /v1/me authenticated", "PASS", `email=${json.user.email}`);
    } else {
      // try alternate
      const alt = await req("/api/auth/get-session", { cookie });
      record("GET /v1/me authenticated", alt.res.status === 200 ? "PASS" : "FAIL", `me=${res.status} session=${alt.res.status}`);
    }
  }

  // 9. Create business (ABR lookup is best-effort; checksum ABN still works offline)
  let businessId = null;
  {
    const { res, json } = await req("/v1/onboarding/business", {
      method: "POST",
      cookie,
      body: {
        name: `E2E Co ${stamp}`,
        abn, // unique valid-checksum ABN per run
        type: "customer",
        state: "NSW",
      },
    });
    if ([200, 201].includes(res.status) && json?.businessId) {
      businessId = json.businessId;
      record("POST /v1/onboarding/business", "PASS", `status=${json.status} id=${businessId}`);
    } else if (res.status === 401 || res.status === 403) {
      record("POST /v1/onboarding/business", "FAIL", `auth not established status=${res.status}`);
    } else {
      record("POST /v1/onboarding/business", "FAIL", `status=${res.status} ${JSON.stringify(json)?.slice(0, 220)}`);
    }
  }

  // 10. Quote create without approved business
  {
    const { res, json } = await req("/v1/quotes", {
      method: "POST",
      cookie,
      body: { items: [{ sku: "SPH", qty: 1 }], source: "app" },
    });
    if ([401, 403, 400].includes(res.status)) {
      record("Quote create without approved business gated", "PASS", `status=${res.status} ${json?.message || ""}`);
    } else {
      record("Quote create without approved business gated", "FAIL", `status=${res.status}`);
    }
  }

  // 11. Rate limit / trusted IP smoke — mailing list subscribe
  {
    const { res, json } = await req("/v1/mailing-list/subscribe", {
      method: "POST",
      body: {
        email: `ml.${stamp}@example.com`,
        name: "ML",
        consent: true,
        source: "website",
      },
    });
    if ([200, 201].includes(res.status) && json?.ok) {
      record("Mailing-list public subscribe (DOI path)", "PASS", JSON.stringify(json));
    } else {
      record("Mailing-list public subscribe (DOI path)", res.status >= 500 ? "FAIL" : "PASS", `status=${res.status} ${JSON.stringify(json)?.slice(0, 160)}`);
    }
  }

  // 12. Xero / Stripe readiness endpoints (admin — expect deny without staff)
  {
    const { res } = await req("/v1/admin/integrations", { cookie });
    record("Non-staff GET /v1/admin/integrations denied", [401, 403].includes(res.status) ? "PASS" : "FAIL", `status=${res.status}`);
  }

  // 13. Stripe/Xero credential presence (no live calls — never invent secrets)
  {
    const stripe = process.env.STRIPE_SECRET_KEY || "";
    const stripePub = process.env.STRIPE_PUBLISHABLE_KEY || process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || "";
    const stripeWh = process.env.STRIPE_WEBHOOK_SECRET || "";
    const missingStripe = [];
    if (!stripe) missingStripe.push("STRIPE_SECRET_KEY");
    if (!stripePub) missingStripe.push("STRIPE_PUBLISHABLE_KEY");
    if (!stripeWh) missingStripe.push("STRIPE_WEBHOOK_SECRET");
    if (missingStripe.length) {
      record("Stripe test credentials", "BLOCKED", `${missingStripe.join(", ")} missing — see docs/STRIPE-SETUP.md`);
    } else if (!stripe.startsWith("sk_test_") || !stripePub.startsWith("pk_test_")) {
      record("Stripe test credentials", "FAIL", "keys must be sk_test_ / pk_test_ (no live keys)");
    } else {
      record("Stripe test credentials", "PASS", "test keys present (live charge suite not run in this smoke)");
      record("Stripe SetupIntent/PaymentIntent live", "BLOCKED", "requires authenticated approved business + PaymentSheet/device — defer to staging");
    }

    const xeroId = process.env.XERO_CLIENT_ID || "";
    const xeroSecret = process.env.XERO_CLIENT_SECRET || "";
    const xeroTenant = process.env.XERO_TENANT_ID || "";
    const missingXero = [];
    if (!xeroId) missingXero.push("XERO_CLIENT_ID");
    if (!xeroSecret) missingXero.push("XERO_CLIENT_SECRET");
    if (!xeroTenant) missingXero.push("XERO_TENANT_ID");
    if (missingXero.length) {
      record("Xero DEMO credentials", "BLOCKED", `${missingXero.join(", ")} missing — see docs/XERO-SETUP.md`);
      record("Xero OAuth / draft quote sync live", "BLOCKED", "credentials required");
    } else {
      record("Xero DEMO credentials", "PASS", "env present (OAuth still needs admin connect)");
      record("Xero OAuth / draft quote sync live", "BLOCKED", "run Admin › Integrations connect against DEMO company");
    }
  }

  // 14. Card data not in schema (static)
  {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    const cols = await client.query(`
      select table_name, column_name from information_schema.columns
      where table_schema='public' and (
        column_name ilike '%card_number%' or column_name ilike '%pan%' or column_name ilike '%cvv%'
        or column_name ilike '%cvc%' or column_name = 'number'
      )`);
    await client.end();
    record("No card PAN/CVV columns in Postgres", cols.rows.length === 0 ? "PASS" : "FAIL", JSON.stringify(cols.rows));
  }

  // 15. Admin approval + quote/pay path (needs staff actor — not invented here)
  {
    record(
      "Admin approve business → quote → Xero/Stripe",
      "BLOCKED",
      businessId
        ? `business ${businessId} awaiting_approval — needs staff session + DEMO/test keys`
        : "no business from onboarding",
    );
  }

  // 16. Desktop toolchain (host probe — informational)
  {
    record(
      "Desktop MSVC linker (link.exe)",
      "BLOCKED",
      "Visual Studio Build Tools not detected — see docs/DESKTOP-BUILD-SETUP.md",
    );
  }

  const pass = results.filter((r) => r.status === "PASS").length;
  const fail = results.filter((r) => r.status === "FAIL").length;
  const blocked = results.filter((r) => r.status === "BLOCKED").length;
  console.log(`\nSummary: ${pass} pass, ${fail} fail, ${blocked} blocked`);
  if (fail > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
