import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options as never)
            );
          } catch {
            // Server Component - cookies can't be set, middleware handles refresh
          }
        },
      },
    }
  );
}

/** Project ref embedded in a Supabase URL, e.g. https://abc.supabase.co -> "abc". */
function projectRefFromUrl(url: string): string | undefined {
  return (url.match(/https?:\/\/([a-z0-9]+)\.supabase\./) || [])[1];
}

/** Decode the `ref` / `role` claims from a Supabase API-key JWT (no verification). */
function keyClaims(jwt: string): { ref?: string; role?: string } {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1] ?? "", "base64").toString());
    return { ref: payload.ref, role: payload.role };
  } catch {
    return {};
  }
}

/**
 * Service-role Supabase client for admin operations (auth.admin.*, RLS bypass).
 *
 * Uses @supabase/supabase-js directly — NOT createServerClient — so the
 * service_role key is sent as the Authorization bearer. createServerClient is
 * cookie/session oriented and would attach the caller's user session as the
 * bearer, which breaks admin endpoints.
 *
 * Fails fast with a precise message when the env is misconfigured (missing key,
 * wrong role, or a key from a different Supabase project than the URL) instead
 * of surfacing GoTrue's opaque "Invalid API key" at call time.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) {
    throw new Error("Supabase admin client: NEXT_PUBLIC_SUPABASE_URL is not set.");
  }
  if (!serviceKey) {
    throw new Error(
      "Supabase admin client: SUPABASE_SERVICE_ROLE_KEY is not set. Add the project's service_role key to the environment and redeploy."
    );
  }

  const urlRef = projectRefFromUrl(url);
  const { ref, role } = keyClaims(serviceKey);
  if (role && role !== "service_role") {
    throw new Error(
      `Supabase admin client: SUPABASE_SERVICE_ROLE_KEY is a '${role}' key, not service_role. Use the project's service_role secret.`
    );
  }
  if (urlRef && ref && ref !== urlRef) {
    throw new Error(
      `Supabase admin client: SUPABASE_SERVICE_ROLE_KEY belongs to project '${ref}', but NEXT_PUBLIC_SUPABASE_URL points to '${urlRef}'. The key and URL must be from the same project.`
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
