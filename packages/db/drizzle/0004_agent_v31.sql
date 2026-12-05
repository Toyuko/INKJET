-- Agent v3.1 additive tables. Pins have postcode only (no customer PII columns).
CREATE TABLE IF NOT EXISTS "agent_allocations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "agent_business_id" uuid NOT NULL REFERENCES "businesses"("id"),
  "customer_business_id" uuid REFERENCES "businesses"("id"),
  "abn" text,
  "business_name" text NOT NULL,
  "status" text DEFAULT 'nominated' NOT NULL,
  "nominated_by_user_id" text REFERENCES "user"("id"),
  "reviewed_by_user_id" text REFERENCES "user"("id"),
  "review_note" text,
  "override_reason" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "reviewed_at" timestamptz,
  "ended_at" timestamptz
);

CREATE TABLE IF NOT EXISTS "consumable_discount_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "agent_business_id" uuid NOT NULL REFERENCES "businesses"("id"),
  "allocation_id" uuid REFERENCES "agent_allocations"("id"),
  "customer_business_id" uuid REFERENCES "businesses"("id"),
  "requested_bps" integer NOT NULL,
  "reason" text NOT NULL,
  "status" text DEFAULT 'requested' NOT NULL,
  "effective_on" text,
  "reviewed_by_user_id" text REFERENCES "user"("id"),
  "review_note" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "reviewed_at" timestamptz
);

CREATE TABLE IF NOT EXISTS "enquiry_pins" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "agent_business_id" uuid NOT NULL REFERENCES "businesses"("id"),
  "postcode" text NOT NULL,
  "source" text DEFAULT 'agent' NOT NULL,
  "source_id" text,
  "expires_at" timestamptz NOT NULL,
  "removed_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "agent_ad_campaigns" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "agent_business_id" uuid NOT NULL REFERENCES "businesses"("id"),
  "title" text NOT NULL,
  "template_code" text DEFAULT 'standard' NOT NULL,
  "postcodes" text[] DEFAULT '{}' NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "proof_keys" text[] DEFAULT '{}' NOT NULL,
  "quarter" text NOT NULL,
  "tracked_code" text NOT NULL,
  "reward_status" text DEFAULT 'none' NOT NULL,
  "reject_reason" text,
  "reviewed_by_user_id" text REFERENCES "user"("id"),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "reviewed_at" timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS "agent_ad_campaigns_tracked_code" ON "agent_ad_campaigns" ("tracked_code");

CREATE TABLE IF NOT EXISTS "area_checks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "staff_user_id" text REFERENCES "user"("id"),
  "source" text NOT NULL,
  "postcode" text,
  "abn" text,
  "match_kind" text NOT NULL,
  "matched_agent_business_id" uuid REFERENCES "businesses"("id"),
  "decision" text NOT NULL,
  "staff_warning" text,
  "override_reason" text,
  "agent_response" text,
  "matches" jsonb DEFAULT '[]' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "payout_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "agent_business_id" uuid NOT NULL REFERENCES "businesses"("id"),
  "amount_cents" integer NOT NULL,
  "status" text DEFAULT 'requested' NOT NULL,
  "reject_reason" text,
  "xero_reference" text,
  "reviewed_by_user_id" text REFERENCES "user"("id"),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "reviewed_at" timestamptz,
  "paid_at" timestamptz
);

CREATE TABLE IF NOT EXISTS "map_access_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "staff_user_id" text NOT NULL REFERENCES "user"("id"),
  "action" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
