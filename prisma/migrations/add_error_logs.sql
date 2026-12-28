-- Error log table for the Super Admin error viewer.
-- Idempotent: safe to run more than once. Run this ON THE LIVE DATABASE
-- (Supabase project puqujoxyxoyptfnpbglj) before/after deploying the error-log
-- feature — the app degrades gracefully until the table exists.

CREATE TABLE IF NOT EXISTS public.error_logs (
  id         text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  message    text NOT NULL,
  stack      text,
  digest     text,
  url        text,
  method     text,
  source     text DEFAULT 'server',
  user_id    text,
  user_email text
);

CREATE INDEX IF NOT EXISTS error_logs_created_at_idx ON public.error_logs (created_at);
