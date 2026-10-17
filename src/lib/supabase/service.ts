import { createClient } from "@supabase/supabase-js";

/**
 * A pure service-role Supabase client for trusted server-side operations such as
 * Storage uploads that must bypass Row-Level Security.
 *
 * Unlike `createAdminClient` (the cookie-aware SSR client), this never adopts the
 * caller's user session — with the service-role key, the cookie session would
 * otherwise override it and requests would run as the signed-in user, failing
 * RLS ("new row violates row-level security policy"). Server-only: relies on
 * SUPABASE_SERVICE_ROLE_KEY and must never be imported into client code.
 */
export function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
