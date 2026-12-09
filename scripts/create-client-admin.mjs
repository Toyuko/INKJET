/**
 * One-shot: create a client admin on staging (Better Auth + staff row).
 * Usage: node --env-file=.env.neon.staging scripts/create-client-admin.mjs
 * Does not print DATABASE_URL.
 */
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = resolve(root, ".env.neon.staging");
const raw = readFileSync(envPath, "utf8");
const line = raw.split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL="));
if (!line) throw new Error("DATABASE_URL missing from .env.neon.staging");
const databaseUrl = line.slice("DATABASE_URL=".length).trim().replace(/^"|"$/g, "");

const API = (process.env.IJP_API_BASE_URL || "https://inkjetprint-api-staging.ijp-touy.workers.dev").replace(/\/$/, "");
const ORIGIN = process.env.WEB_URL || "https://inkjetprint.vercel.app";

const email = process.env.CLIENT_ADMIN_EMAIL || "client.admin@inkjetprint.com.au";
const password = process.env.CLIENT_ADMIN_PASSWORD || `IjpClient-${randomBytes(4).toString("hex")}!`;
const name = process.env.CLIENT_ADMIN_NAME || "Client Admin";

const sql = neon(databaseUrl);

async function listStaff() {
  return sql`
    select u.email, u.email_verified, s.role
    from "user" u
    left join staff s on s.user_id = u.id
    where s.user_id is not null
    order by u.created_at desc
    limit 20
  `;
}

async function main() {
  console.log("API=", API);
  console.log("WEB=", ORIGIN);
  console.log("Existing staff:");
  console.log(JSON.stringify(await listStaff(), null, 2));

  const existing = await sql`
    select id, email, email_verified from "user" where lower(email) = lower(${email}) limit 1
  `;

  if (!existing[0]) {
    const res = await fetch(`${API}/api/auth/sign-up/email`, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        origin: ORIGIN,
      },
      body: JSON.stringify({ email, password, name }),
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      /* ignore */
    }
    if (![200, 201].includes(res.status) && !json?.user) {
      console.error("SIGNUP_FAIL", res.status, text.slice(0, 500));
      process.exit(1);
    }
    console.log("SIGNUP_OK", res.status);
  } else {
    console.log("USER_EXISTS", existing[0].email);
    console.log("NOTE: password not reset for existing user — use CLIENT_ADMIN_PASSWORD only on first create");
  }

  await sql`update "user" set email_verified = true where lower(email) = lower(${email})`;

  await sql`
    insert into staff (user_id, role)
    select id, 'admin' from "user" where lower(email) = lower(${email})
    on conflict (user_id) do update set role = 'admin'
  `;

  const check = await sql`
    select u.email, u.email_verified, s.role
    from "user" u
    join staff s on s.user_id = u.id
    where lower(u.email) = lower(${email})
    limit 1
  `;

  // Verify sign-in works
  const signIn = await fetch(`${API}/api/auth/sign-in/email`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({ email, password }),
  });
  const signInText = await signIn.text();
  let signInJson = null;
  try {
    signInJson = signInText ? JSON.parse(signInText) : null;
  } catch {
    /* ignore */
  }
  const signInOk = [200, 201].includes(signIn.status) && (signInJson?.user || signInJson?.session);

  console.log("---");
  console.log("STAFF_ROW=", JSON.stringify(check[0] ?? null));
  console.log("SIGNIN_OK=", signInOk, "status=", signIn.status);
  if (!existing[0]) {
    console.log("LOGIN_URL=", `${ORIGIN}/sign-in`);
    console.log("ADMIN_URL=", `${ORIGIN}/admin`);
    console.log("EMAIL=", email);
    console.log("PASSWORD=", password);
  } else if (!signInOk) {
    console.log("EMAIL=", email);
    console.log("PASSWORD_RESET_NEEDED=true");
    console.log("SIGNIN_BODY=", signInText.slice(0, 300));
  } else {
    console.log("EMAIL=", email);
    console.log("PASSWORD=", password);
    console.log("LOGIN_URL=", `${ORIGIN}/sign-in`);
    console.log("ADMIN_URL=", `${ORIGIN}/admin`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
