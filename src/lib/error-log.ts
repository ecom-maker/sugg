import { prisma } from "@/lib/prisma";

/**
 * Best-effort error capture for the Super Admin error viewer. Every function
 * here swallows its own failures: logging must NEVER throw into the request it
 * is trying to record, and it must not break if the `error_logs` table does not
 * exist yet (it is created by prisma/migrations/add_error_logs.sql on the live
 * DB). No secrets are captured — only message, stack, url, method and the
 * acting user's id/email.
 */

export interface RecordErrorInput {
  message: string;
  stack?: string | null;
  digest?: string | null;
  url?: string | null;
  method?: string | null;
  source?: "server" | "client";
  userId?: string | null;
  userEmail?: string | null;
}

export async function recordError(input: RecordErrorInput): Promise<void> {
  try {
    await prisma.errorLog.create({
      data: {
        message: (input.message || "Unknown error").slice(0, 4000),
        stack: input.stack ? input.stack.slice(0, 8000) : null,
        digest: input.digest ?? null,
        url: input.url ?? null,
        method: input.method ?? null,
        source: input.source ?? "server",
        userId: input.userId ?? null,
        userEmail: input.userEmail ?? null,
      },
    });
  } catch {
    // Table missing, DB unreachable, etc. — never surface a logging failure.
  }
}

function base64urlToString(b64url: string): string {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(b64, "base64").toString("utf8");
}

/** Decode a JWT payload without verifying (best-effort, for the `sub` claim). */
function jwtSub(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const json = JSON.parse(base64urlToString(payload));
    return typeof json.sub === "string" ? json.sub : null;
  } catch {
    return null;
  }
}

/**
 * Best-effort: resolve the signed-in user from a raw Cookie header, by reading
 * the Supabase auth-token cookie (possibly chunked) and decoding the JWT `sub`.
 * Returns nulls on any problem.
 */
export async function userFromCookieHeader(
  cookieHeader: string | null | undefined
): Promise<{ userId: string | null; userEmail: string | null }> {
  const empty = { userId: null, userEmail: null };
  if (!cookieHeader) return empty;
  try {
    const pairs = cookieHeader.split(/;\s*/).map((c) => {
      const i = c.indexOf("=");
      return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))] as const;
    });
    // Supabase stores the session in sb-<ref>-auth-token, sometimes split into
    // .0, .1 chunks. Collect and concatenate in order.
    const chunks = pairs
      .filter(([k]) => /sb-.*-auth-token(\.\d+)?$/.test(k))
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
    if (chunks.length === 0) return empty;
    let raw = chunks.map(([, v]) => v).join("");
    if (raw.startsWith("base64-")) raw = Buffer.from(raw.slice(7), "base64").toString("utf8");
    const parsed = JSON.parse(raw);
    const accessToken: string | undefined = Array.isArray(parsed)
      ? parsed[0]
      : parsed?.access_token;
    if (!accessToken) return empty;
    const sub = jwtSub(accessToken);
    if (!sub) return empty;
    const user = await prisma.user.findUnique({
      where: { supabaseId: sub },
      select: { id: true, email: true },
    });
    return { userId: user?.id ?? null, userEmail: user?.email ?? null };
  } catch {
    return empty;
  }
}
