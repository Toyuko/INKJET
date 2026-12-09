CREATE TABLE "ai_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"account_id" uuid,
	"access_level" text NOT NULL,
	"kind" text DEFAULT 'search' NOT NULL,
	"place" text,
	"question" text NOT NULL,
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"answered" boolean DEFAULT false NOT NULL,
	"cost_micro_cents" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "content_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seller_id" uuid NOT NULL,
	"asset_id" uuid,
	"platform" text NOT NULL,
	"link" text NOT NULL,
	"status" text DEFAULT 'live' NOT NULL,
	"takedown_sent_at" timestamp with time zone,
	"takedown_confirmed_at" timestamp with time zone,
	"takedown_proof_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "demo_kits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"serial" text NOT NULL,
	"seller_id" uuid,
	"loaned_at" timestamp with time zone,
	"status" text DEFAULT 'available' NOT NULL,
	"seller_paid_printer_sales" integer DEFAULT 0 NOT NULL,
	"last_activity_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "demo_kits_serial_unique" UNIQUE("serial")
);--> statement-breakpoint
CREATE TABLE "finance_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"quote_id" uuid,
	"partner" text,
	"consent_at" timestamp with time zone,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "lead_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"postcode" text NOT NULL,
	"product_interest" text NOT NULL,
	"lead_id" uuid,
	"offered_to" uuid[] DEFAULT '{}' NOT NULL,
	"offered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_by" uuid,
	"accepted_at" timestamp with time zone,
	"protection_ends_at" timestamp with time zone
);--> statement-breakpoint
CREATE TABLE "line_machines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"printer_id" uuid NOT NULL,
	"machine_type" text NOT NULL,
	"catalogue_id" uuid,
	"brand" text,
	"model" text,
	"supplier_name" text,
	"supplier_contact" text,
	"bracket" text,
	"photocell" text,
	"encoder" text,
	"photo_key" text,
	"approved" boolean DEFAULT false NOT NULL,
	"approved_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "machine_catalogue" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"machine_type" text NOT NULL,
	"brand" text NOT NULL,
	"model" text NOT NULL,
	"approved" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "machine_compatibility" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"printer_model" text NOT NULL,
	"catalogue_id" uuid NOT NULL,
	"bracket" text,
	"trigger" text,
	"source_line_machine_id" uuid,
	"approved_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid,
	"is_flash" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	"image_key" text,
	"short_description" text,
	"full_terms" text,
	"rule_id" uuid,
	"audience" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"claim_limit" integer,
	"stacking_group" text,
	"notify_at_launch" boolean DEFAULT false NOT NULL,
	"notify_before_end" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"approved_by_user_id" text,
	"approved_at" timestamp with time zone,
	"report" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "partner_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"referral_id" uuid,
	"agent_id" uuid,
	"rate" numeric NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"agent_last_sale_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "partner_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"business_id" uuid,
	"role" text NOT NULL,
	"status" text DEFAULT 'applied' NOT NULL,
	"agreement_version" text,
	"abn" text,
	"gst_status" text,
	"area" text,
	"trade" text,
	"experience" text,
	"reference" text,
	"insurance_key" text,
	"electrical_licence" text,
	"training_done_at" timestamp with time zone,
	"certified_at" timestamp with time zone,
	"cert_expires_at" timestamp with time zone,
	"level" text DEFAULT 'none' NOT NULL,
	"signup_source" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "protection_claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"business_name" text,
	"abn" text,
	"postcode" text,
	"kind" text NOT NULL,
	"evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"activity_log" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'active' NOT NULL
);--> statement-breakpoint
CREATE TABLE "referrals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"referrer_account_id" uuid NOT NULL,
	"referrer_user_id" text,
	"type" text NOT NULL,
	"business_name" text NOT NULL,
	"contact_name" text,
	"email" text,
	"email_domain" text,
	"phone" text,
	"abn" text,
	"abn_valid" boolean,
	"note" text,
	"contact_consent" boolean DEFAULT false NOT NULL,
	"signed_up_via_link" boolean DEFAULT false NOT NULL,
	"referred_business_id" uuid,
	"referred_agent_business_id" uuid,
	"source" text DEFAULT 'form' NOT NULL,
	"supplier_id" uuid,
	"stage" text DEFAULT 'submitted' NOT NULL,
	"stage_dates" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"assigned_agent_id" uuid,
	"qualified_by_user_id" text,
	"rejected_reason" text,
	"checks" jsonb,
	"agent_first_paid_sale_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "referrals_code_unique" UNIQUE("code")
);--> statement-breakpoint
CREATE TABLE "rent_to_buy" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"equipment" text NOT NULL,
	"serial" text,
	"equipment_id" uuid,
	"term_months" integer NOT NULL,
	"frequency" text NOT NULL,
	"instalment_cents" integer NOT NULL,
	"paid_to_date_cents" integer DEFAULT 0 NOT NULL,
	"ppsr_registration" text,
	"buyout_amount_cents" integer,
	"xero_repeating_invoice_id" text,
	"status" text DEFAULT 'applied' NOT NULL,
	"approved_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "reward_claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rule_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"season_key" text NOT NULL,
	"target_ref" text,
	"source_event" text NOT NULL,
	"source_ref" text,
	"amount_ex_gst_cents" integer,
	"options" jsonb NOT NULL,
	"chosen_index" integer,
	"value_cents" integer DEFAULT 0 NOT NULL,
	"status" text NOT NULL,
	"ledger_entry_id" uuid,
	"voucher_id" uuid,
	"xero_invoice_id" text,
	"chose_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"issued_at" timestamp with time zone
);--> statement-breakpoint
CREATE TABLE "reward_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"rule_id" uuid,
	"source_event" text NOT NULL,
	"source_ref" text,
	"points" integer NOT NULL,
	"status" text NOT NULL,
	"reverses_entry_id" uuid,
	"expires_at" timestamp with time zone,
	"used_on_quote_id" uuid,
	"reason" text,
	"actor_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "reward_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text,
	"name" text NOT NULL,
	"event" text NOT NULL,
	"conditions" jsonb NOT NULL,
	"reward_type" text NOT NULL,
	"reward" jsonb NOT NULL,
	"limits" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"stacking_group" text,
	"season_id" uuid,
	"offer_id" uuid,
	"status" text DEFAULT 'draft' NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"created_by_user_id" text,
	"updated_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "seasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"created_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "seller_milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seller_id" uuid NOT NULL,
	"step" integer NOT NULL,
	"upload_id" uuid,
	"done_at" timestamp with time zone,
	"verified_by_user_id" text,
	"still_live" boolean DEFAULT true NOT NULL,
	"edc_authorised_at" timestamp with time zone,
	"edc_authorised_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "service_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" text NOT NULL,
	"customer_id" uuid NOT NULL,
	"printer_id" uuid,
	"postcode" text,
	"partner_id" uuid,
	"status" text DEFAULT 'requested' NOT NULL,
	"checklist" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"photo_keys" text[] DEFAULT '{}' NOT NULL,
	"fee_cents" integer,
	"payout_id" uuid,
	"rating" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "suppliers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"category" text NOT NULL,
	"business_name" text NOT NULL,
	"contact" text,
	"referral_id" uuid,
	"prompted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "uploads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uploader_id" text NOT NULL,
	"account_id" uuid,
	"type" text NOT NULL,
	"purpose" text NOT NULL,
	"platform" text,
	"file_key" text,
	"link" text,
	"link_normalised" text,
	"mime" text,
	"size_bytes" integer,
	"sha256" text,
	"printer_id" uuid,
	"milestone_step" integer,
	"auto_check_result" jsonb,
	"ai_result" text,
	"ai_confidence" numeric,
	"ai_flags" text[],
	"route" text DEFAULT 'human_review' NOT NULL,
	"sampled_for_check" boolean DEFAULT false NOT NULL,
	"reviewer_id" text,
	"decision" text DEFAULT 'pending' NOT NULL,
	"reason" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "agreement_acceptances" ADD COLUMN "device" text;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "company" text DEFAULT 'IJP' NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "ai_audience" text;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "doc_type" text DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "doc_status" text DEFAULT 'draft' NOT NULL;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "code" text;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "rule_id" uuid;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "claim_id" uuid;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "scopes" text[];--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "amount_cents" integer;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "max_discount_cents" integer;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "min_order_cents" integer;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "max_cartridges" integer;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "max_items" integer;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "stacking_group" text;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "used_on_invoice_id" text;--> statement-breakpoint
ALTER TABLE "ai_questions" ADD CONSTRAINT "ai_questions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_questions" ADD CONSTRAINT "ai_questions_account_id_businesses_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."businesses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_seller_id_partner_roles_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."partner_roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_kits" ADD CONSTRAINT "demo_kits_seller_id_partner_roles_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."partner_roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_applications" ADD CONSTRAINT "finance_applications_customer_id_businesses_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_applications" ADD CONSTRAINT "finance_applications_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_offers" ADD CONSTRAINT "lead_offers_accepted_by_partner_roles_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."partner_roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "line_machines" ADD CONSTRAINT "line_machines_account_id_businesses_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "line_machines" ADD CONSTRAINT "line_machines_printer_id_equipment_id_fk" FOREIGN KEY ("printer_id") REFERENCES "public"."equipment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "line_machines" ADD CONSTRAINT "line_machines_catalogue_id_machine_catalogue_id_fk" FOREIGN KEY ("catalogue_id") REFERENCES "public"."machine_catalogue"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "line_machines" ADD CONSTRAINT "line_machines_approved_by_user_id_user_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "machine_compatibility" ADD CONSTRAINT "machine_compatibility_catalogue_id_machine_catalogue_id_fk" FOREIGN KEY ("catalogue_id") REFERENCES "public"."machine_catalogue"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "machine_compatibility" ADD CONSTRAINT "machine_compatibility_source_line_machine_id_line_machines_id_fk" FOREIGN KEY ("source_line_machine_id") REFERENCES "public"."line_machines"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "machine_compatibility" ADD CONSTRAINT "machine_compatibility_approved_by_user_id_user_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_approved_by_user_id_user_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_rates" ADD CONSTRAINT "partner_rates_account_id_businesses_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_rates" ADD CONSTRAINT "partner_rates_referral_id_referrals_id_fk" FOREIGN KEY ("referral_id") REFERENCES "public"."referrals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_rates" ADD CONSTRAINT "partner_rates_agent_id_businesses_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_roles" ADD CONSTRAINT "partner_roles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_roles" ADD CONSTRAINT "partner_roles_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "protection_claims" ADD CONSTRAINT "protection_claims_agent_id_businesses_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_account_id_businesses_id_fk" FOREIGN KEY ("referrer_account_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_user_id_user_id_fk" FOREIGN KEY ("referrer_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referred_business_id_businesses_id_fk" FOREIGN KEY ("referred_business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referred_agent_business_id_businesses_id_fk" FOREIGN KEY ("referred_agent_business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_assigned_agent_id_businesses_id_fk" FOREIGN KEY ("assigned_agent_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_qualified_by_user_id_user_id_fk" FOREIGN KEY ("qualified_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rent_to_buy" ADD CONSTRAINT "rent_to_buy_customer_id_businesses_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rent_to_buy" ADD CONSTRAINT "rent_to_buy_equipment_id_equipment_id_fk" FOREIGN KEY ("equipment_id") REFERENCES "public"."equipment"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rent_to_buy" ADD CONSTRAINT "rent_to_buy_approved_by_user_id_user_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_claims" ADD CONSTRAINT "reward_claims_rule_id_reward_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."reward_rules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_claims" ADD CONSTRAINT "reward_claims_account_id_businesses_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_ledger" ADD CONSTRAINT "reward_ledger_account_id_businesses_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_ledger" ADD CONSTRAINT "reward_ledger_rule_id_reward_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."reward_rules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_ledger" ADD CONSTRAINT "reward_ledger_used_on_quote_id_quotes_id_fk" FOREIGN KEY ("used_on_quote_id") REFERENCES "public"."quotes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_rules" ADD CONSTRAINT "reward_rules_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_rules" ADD CONSTRAINT "reward_rules_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_rules" ADD CONSTRAINT "reward_rules_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_rules" ADD CONSTRAINT "reward_rules_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seller_milestones" ADD CONSTRAINT "seller_milestones_seller_id_partner_roles_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."partner_roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seller_milestones" ADD CONSTRAINT "seller_milestones_verified_by_user_id_user_id_fk" FOREIGN KEY ("verified_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seller_milestones" ADD CONSTRAINT "seller_milestones_edc_authorised_by_user_id_user_id_fk" FOREIGN KEY ("edc_authorised_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_jobs" ADD CONSTRAINT "service_jobs_customer_id_businesses_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_jobs" ADD CONSTRAINT "service_jobs_printer_id_equipment_id_fk" FOREIGN KEY ("printer_id") REFERENCES "public"."equipment"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_jobs" ADD CONSTRAINT "service_jobs_partner_id_partner_roles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_account_id_businesses_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_referral_id_referrals_id_fk" FOREIGN KEY ("referral_id") REFERENCES "public"."referrals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_uploader_id_user_id_fk" FOREIGN KEY ("uploader_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_account_id_businesses_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_printer_id_equipment_id_fk" FOREIGN KEY ("printer_id") REFERENCES "public"."equipment"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_questions_created" ON "ai_questions" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "machine_catalogue_brand_model" ON "machine_catalogue" USING btree ("brand","model");--> statement-breakpoint
CREATE UNIQUE INDEX "partner_rates_account" ON "partner_rates" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "partner_roles_user_role" ON "partner_roles" USING btree ("user_id","role");--> statement-breakpoint
CREATE INDEX "referrals_referrer" ON "referrals" USING btree ("referrer_account_id");--> statement-breakpoint
CREATE INDEX "referrals_abn" ON "referrals" USING btree ("abn");--> statement-breakpoint
CREATE INDEX "referrals_domain" ON "referrals" USING btree ("email_domain");--> statement-breakpoint
CREATE INDEX "reward_claims_rule_account" ON "reward_claims" USING btree ("rule_id","account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reward_claims_once" ON "reward_claims" USING btree ("rule_id","account_id","source_event","source_ref");--> statement-breakpoint
CREATE INDEX "reward_ledger_account" ON "reward_ledger" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "reward_ledger_source" ON "reward_ledger" USING btree ("source_event","source_ref");--> statement-breakpoint
CREATE UNIQUE INDEX "reward_rules_key" ON "reward_rules" USING btree ("key");--> statement-breakpoint
CREATE INDEX "reward_rules_event_status" ON "reward_rules" USING btree ("event","status");--> statement-breakpoint
CREATE UNIQUE INDEX "seller_milestones_step" ON "seller_milestones" USING btree ("seller_id","step");--> statement-breakpoint
CREATE INDEX "uploads_sha" ON "uploads" USING btree ("sha256");--> statement-breakpoint
CREATE INDEX "uploads_link" ON "uploads" USING btree ("link_normalised");--> statement-breakpoint
CREATE INDEX "uploads_decision" ON "uploads" USING btree ("decision");
