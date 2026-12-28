-- Feature flags table for the Super Admin feature-toggle surface.
-- Idempotent: safe to run more than once. Run this ON THE LIVE DATABASE
-- (Supabase project puqujoxyxoyptfnpbglj) before/after deploying the
-- feature-flags feature — the app degrades gracefully (flags fall back to their
-- code-defined defaults) until the table exists.

CREATE TABLE IF NOT EXISTS public.feature_flags (
  id         text PRIMARY KEY,
  key        text NOT NULL UNIQUE,
  enabled    boolean NOT NULL DEFAULT false,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
