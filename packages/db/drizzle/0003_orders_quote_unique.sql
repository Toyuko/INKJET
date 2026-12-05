-- One order per quote (Prompt 26 commerce harden). Dedupe before apply if staging has duplicates.
CREATE UNIQUE INDEX IF NOT EXISTS "orders_quote_id_unique" ON "orders" ("quote_id");
