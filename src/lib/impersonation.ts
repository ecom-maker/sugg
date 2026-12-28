/**
 * Shared impersonation ("view as") primitives. Deliberately dependency-free
 * (no Prisma, no next/headers) so it can be imported from Edge middleware,
 * server actions and the auth core alike.
 *
 * Security model: the cookie only NAMES who to view as. All authority comes
 * from the real Supabase session verified in getAuthUser — impersonation is
 * honoured only when the verified session belongs to a SUPER_ADMIN whose id
 * matches `adminId`. A forged cookie on a non-admin session does nothing.
 */
export const IMPERSONATE_COOKIE = "sugg_impersonate";

export interface ImpersonationState {
  adminId: string;
  targetUserId: string;
  startedAt: string;
}

export function parseImpersonation(raw: string | undefined | null): ImpersonationState | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw);
    if (o && typeof o.adminId === "string" && typeof o.targetUserId === "string") {
      return { adminId: o.adminId, targetUserId: o.targetUserId, startedAt: String(o.startedAt ?? "") };
    }
  } catch {
    /* malformed cookie — treat as absent */
  }
  return null;
}
