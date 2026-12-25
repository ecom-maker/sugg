-- Employee status lifecycle (ACTIVE / SUSPENDED / TERMINATED). Idempotent.
-- Run on the live project BEFORE the app deploy serves, or employee pages break.

-- 1) Enum type
DO $$ BEGIN
  CREATE TYPE "EmployeeStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'TERMINATED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- 2) Column (NOT NULL, defaults to ACTIVE for existing rows)
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS status "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE';

-- 3) Backfill: previously-deactivated employees become SUSPENDED (reversible),
--    not TERMINATED. Safe to re-run.
UPDATE employees SET status = 'SUSPENDED' WHERE is_active = false AND status = 'ACTIVE';
