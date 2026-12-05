/**
 * Creates a local desktop QA user (sign-up + email verify + business onboard).
 * Run: node --env-file=.env apps/desktop/scripts/create-qa-user.mjs
 */
import pg from "pg";

const BASE = (process.env.IJP_API_BASE_URL || process.env.API_URL || process.env.BETTER_AUTH_URL || "http://localhost:8787").replace(/\/$/, "");
const ORIGIN = process.env.WEB_URL || "http://localhost:3000";
const email = process.env.IJP_QA_EMAIL || "desktop.qa@example.com";
const password = process.env.IJP_QA_PASSWORD || "Desktop-QA-Test-12";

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

async function req(path, { method = "GET", body, headers = {}, cookie } = {}) {
  const h = { accept: "application/json", origin: ORIGIN, ...headers };
  if (cookie) h.cookie = cookie;
  if (body !== undefined) h["content-type"] = "application/json";
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: h,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return {
    res,
    json,
    setCookie: res.headers.getSetCookie?.() ?? [],
    token: res.headers.get("set-auth-token"),
  };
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

async function verifyEmail(userEmail) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query(`update "user" set email_verified = true where lower(email) = lower($1)`, [userEmail]);
  // Best-effort approve linked business (table names vary by migration).
  for (const sql of [
    `update businesses set approved = true where id in (select business_id from members m join "user" u on u.id = m.user_id where lower(u.email) = lower($1))`,
    `update "business" set approved = true where id in (select "businessId" from "member" m join "user" u on u.id = m."userId" where lower(u.email) = lower($1))`,
    `update business set approved_at = now() where id in (select business_id from member m join "user" u on u.id = m.user_id where lower(u.email) = lower($1))`,
  ]) {
    try {
      await client.query(sql, [userEmail]);
      break;
    } catch {
      /* try next naming */
    }
  }
  await client.end();
}

async function main() {
  console.log(`API ${BASE}`);

  let sign = await req("/api/auth/sign-in/email", { method: "POST", body: { email, password } });
  if (!sign.res.ok) {
    const up = await req("/api/auth/sign-up/email", { method: "POST", body: { email, password, name: "Desktop QA" } });
    console.log(`sign-up ${up.res.status} ${JSON.stringify(up.json)?.slice(0, 200)}`);
    if (![200, 201].includes(up.res.status) && up.res.status !== 422) {
      // 422 may mean already registered under a different code — continue to verify/sign-in
    }
  }

  await verifyEmail(email);
  console.log("email verified (+ business approved if present)");

  sign = await req("/api/auth/sign-in/email", { method: "POST", body: { email, password } });
  console.log(`sign-in ${sign.res.status} token=${Boolean(sign.token)} twoFactor=${Boolean(sign.json?.twoFactorRedirect)}`);
  if (!sign.res.ok) {
    console.error(sign.json);
    process.exit(1);
  }

  let cookie = mergeCookies("", sign.setCookie);
  const authHeaders = sign.token ? { authorization: `Bearer ${sign.token}` } : {};
  let me = await req("/v1/me", { headers: authHeaders, cookie });
  console.log(`me ${me.res.status} ${JSON.stringify(me.json)?.slice(0, 280)}`);

  if (me.res.ok && me.json && !me.json.business) {
    const abn = uniqueValidAbn(Date.now());
    const onboard = await req("/v1/onboarding/business", {
      method: "POST",
      headers: authHeaders,
      cookie,
      body: {
        abn,
        name: "Desktop QA Business",
        industry: "Food",
        state: "VIC",
        type: "customer",
        marketingOptIn: false,
        site: { name: "Factory", state: "VIC", postcode: "3000" },
      },
    });
    console.log(`onboard ${onboard.res.status} ${JSON.stringify(onboard.json)?.slice(0, 250)}`);
    cookie = mergeCookies(cookie, onboard.setCookie);
    await verifyEmail(email);
    me = await req("/v1/me", { headers: authHeaders, cookie });
    console.log(`me after onboard ${me.res.status} ${JSON.stringify(me.json)?.slice(0, 280)}`);
  }

  console.log("\nACCOUNT");
  console.log(`email=${email}`);
  console.log(`password=${password}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
