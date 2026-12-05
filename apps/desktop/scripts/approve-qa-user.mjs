import pg from "pg";

const email = process.env.IJP_QA_EMAIL || "desktop.qa@example.com";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(
  `update businesses
   set access_level = 'approved', approved_at = now(), approved_by = 'desktop-qa-script'
   where id in (
     select m.business_id from members m
     join "user" u on u.id = m.user_id
     where lower(u.email) = lower($1)
   )`,
  [email],
);
await client.query(
  `update members
   set role = 'owner',
       price_permission = true,
       can_pay = true,
       can_approve_requests = true,
       can_control_printers = true
   where user_id in (select id from "user" where lower(email) = lower($1))`,
  [email],
);
const r = await client.query(
  `select b.name, b.access_level, m.role
   from members m
   join businesses b on b.id = m.business_id
   join "user" u on u.id = m.user_id
   where lower(u.email) = lower($1)`,
  [email],
);
console.log(r.rows);
await client.end();
