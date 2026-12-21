-- Track who created each lead, shown as "Created By" in the admin leads list.
-- Nullable + ON DELETE SET NULL so historical/system-created leads (WhatsApp,
-- imports) and deleted users degrade gracefully to "—".
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "created_by_id" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'leads_created_by_id_fkey'
  ) THEN
    ALTER TABLE "leads"
      ADD CONSTRAINT "leads_created_by_id_fkey"
      FOREIGN KEY ("created_by_id") REFERENCES "users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "leads_created_by_id_idx" ON "leads"("created_by_id");
