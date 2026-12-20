-- ============================================================
-- Migration: admission_students table (shared Supabase project)
--
-- The admission app's Student model used to map to a table called "students".
-- When the admission app shares a Supabase project with the chatbot, that name
-- collides with the chatbot's own "students" table (phone, class, stream, ...).
-- The model now maps to "admission_students", so the chatbot's table is never
-- read, altered or dropped by this app.
--
-- RUN THIS FIRST, before the other prisma/migrations/*.sql files.
-- Idempotent and additive. Safe to re-run.
-- Run in the Supabase SQL Editor or via `prisma db execute --url "$DIRECT_URL"`.
-- ============================================================

DO $$ BEGIN
  CREATE TYPE "LeadSource" AS ENUM ('WHATSAPP','AGENCY_REFERRAL','MANUAL_ENTRY');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "admission_students" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "mobile_number_normalized" TEXT,
    "email" TEXT,
    "city" TEXT,
    "country" TEXT,
    "education_level" TEXT,
    "qualification" TEXT,
    "interested_course" TEXT,
    "preferred_college" TEXT,
    "preferred_country" TEXT,
    "shortlisted_college" TEXT,
    "budget" DECIMAL(12,2),
    "budget_min" DECIMAL(12,2),
    "source" "LeadSource" NOT NULL DEFAULT 'WHATSAPP',
    "whatsapp_id" TEXT,
    "agency_id" TEXT,
    "branch_id" TEXT,
    "country_id" TEXT,
    "state_id" TEXT,
    "district_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_anonymized" BOOLEAN NOT NULL DEFAULT false,
    "merged_into_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "admission_students_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "admission_students_mobile_key" ON "admission_students"("mobile");
CREATE UNIQUE INDEX IF NOT EXISTS "admission_students_mobile_number_normalized_key" ON "admission_students"("mobile_number_normalized");
CREATE UNIQUE INDEX IF NOT EXISTS "admission_students_whatsapp_id_key" ON "admission_students"("whatsapp_id");
CREATE INDEX IF NOT EXISTS "idx_admission_students_agency_id" ON "admission_students"("agency_id");
CREATE INDEX IF NOT EXISTS "idx_admission_students_branch_id" ON "admission_students"("branch_id");

-- Foreign keys from admission_students to other admission tables. Each is added
-- only if the referenced table exists and the constraint is not already there.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('admission_students_agency_id_fkey',      'agency_id',      'agencies',        'SET NULL'),
      ('admission_students_branch_id_fkey',      'branch_id',      'agency_branches', 'SET NULL'),
      ('admission_students_country_id_fkey',     'country_id',     'countries',       'SET NULL'),
      ('admission_students_state_id_fkey',       'state_id',       'states',          'SET NULL'),
      ('admission_students_district_id_fkey',    'district_id',    'districts',       'SET NULL'),
      ('admission_students_merged_into_id_fkey', 'merged_into_id', 'admission_students', 'SET NULL')
    ) AS t(cname, col, reftable, ondelete)
  LOOP
    IF to_regclass('public.' || quote_ident(r.reftable)) IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = r.cname) THEN
      EXECUTE format(
        'ALTER TABLE "admission_students" ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I("id") ON DELETE %s ON UPDATE CASCADE',
        r.cname, r.col, r.reftable, r.ondelete);
    END IF;
  END LOOP;
END $$;

-- Re-point every table that referenced the old "students" table so it
-- references "admission_students" instead. Tables that do not exist yet are
-- skipped (they get the right FK when their own migration runs). NOT VALID
-- skips checking existing rows, so rows that still hold chatbot student ids do
-- not block the migration; new and updated rows are checked.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('leads',                    'leads_student_id_fkey',                       'student_id',   'CASCADE'),
      ('student_documents',        'student_documents_student_id_fkey',           'student_id',   'CASCADE'),
      ('student_education_history','student_education_history_student_id_fkey',   'student_id',   'CASCADE'),
      ('student_test_scores',      'student_test_scores_student_id_fkey',         'student_id',   'CASCADE'),
      ('student_shortlists',       'student_shortlists_student_id_fkey',          'student_id',   'CASCADE'),
      ('student_consents',         'student_consents_student_id_fkey',            'student_id',   'CASCADE'),
      ('student_duplicate_flags',  'student_duplicate_flags_student_a_id_fkey',   'student_a_id', 'CASCADE'),
      ('student_duplicate_flags',  'student_duplicate_flags_student_b_id_fkey',   'student_b_id', 'CASCADE'),
      ('whatsapp_messages',        'whatsapp_messages_student_id_fkey',           'student_id',   'CASCADE'),
      ('calls',                    'calls_student_id_fkey',                       'student_id',   'SET NULL'),
      ('applications',             'applications_student_id_fkey',                'student_id',   'CASCADE'),
      ('student_referrals',        'student_referrals_student_id_fkey',           'student_id',   'CASCADE')
    ) AS t(tbl, cname, col, ondelete)
  LOOP
    IF to_regclass('public.' || quote_ident(r.tbl)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I', r.tbl, r.cname);
      EXECUTE format(
        'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES "admission_students"("id") ON DELETE %s ON UPDATE CASCADE NOT VALID',
        r.tbl, r.cname, r.col, r.ondelete);
    END IF;
  END LOOP;
END $$;

-- Done. The chatbot's "students" table is untouched.
