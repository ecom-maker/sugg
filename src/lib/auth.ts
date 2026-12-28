import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import type { AuthUser, UserRole } from "@/types";
import { capabilitiesAllow, type Capability } from "@/lib/capabilities";
import { IMPERSONATE_COOKIE, parseImpersonation } from "@/lib/impersonation";

const AUTH_USER_SELECT = {
  id: true,
  supabaseId: true,
  email: true,
  phone: true,
  fullName: true,
  avatarUrl: true,
  role: true,
  capabilities: true,
  isActive: true,
} as const;

// Memoized per request: the dashboard layout and the page both call
// requireAuth()/requireRole(), which used to repeat the Supabase Auth round trip
// and the users lookup each time. React cache() collapses them into one.
export const getAuthUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await createClient();

  // getClaims() verifies the JWT locally (cached JWKS) when the project uses
  // asymmetric signing keys, avoiding a network call to Supabase Auth. On
  // projects with a shared secret it falls back to a server check, so behavior
  // is the same either way. Account deactivation is still enforced below via
  // users.is_active on every request.
  const { data, error } = await supabase.auth.getClaims();
  const supabaseId = data?.claims?.sub;

  if (error || !supabaseId) return null;

  const dbUser = await prisma.user.findUnique({
    where: { supabaseId },
    select: AUTH_USER_SELECT,
  });

  if (!dbUser || !dbUser.isActive) return null;

  const realUser = dbUser as AuthUser;

  // "View as" — a Super Admin may impersonate another user READ-ONLY. The cookie
  // only names the target; authority is the verified session above. We honour it
  // only when the real session is a Super Admin matching the cookie's adminId, so
  // a forged cookie on any other session is inert. Writes are blocked in
  // middleware while the cookie is set.
  if (realUser.role === "SUPER_ADMIN") {
    const store = await cookies();
    const imp = parseImpersonation(store.get(IMPERSONATE_COOKIE)?.value);
    if (imp && imp.adminId === realUser.id && imp.targetUserId !== realUser.id) {
      const target = await prisma.user.findUnique({
        where: { id: imp.targetUserId },
        select: AUTH_USER_SELECT,
      });
      if (target) {
        return {
          ...(target as AuthUser),
          impersonatedBy: { id: realUser.id, fullName: realUser.fullName },
        };
      }
    }
  }

  return realUser;
});

/** True if the user has been granted the given capability. */
export function hasCapability(user: AuthUser, capability: Capability): boolean {
  return user.capabilities?.includes(capability) ?? false;
}

/**
 * Allow access if the user's role is permitted OR they hold the capability.
 * Use for pages/actions that a role opens by default but a capability can also
 * unlock (e.g. read-only commissions for a granted employee).
 */
export async function requireCapabilityOrRole(
  allowedRoles: UserRole[],
  capability: Capability
): Promise<AuthUser> {
  const user = await requireAuth();
  if (allowedRoles.includes(user.role) || hasCapability(user, capability)) {
    return user;
  }
  redirect("/unauthorized");
}

export async function requireAuth(): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<AuthUser> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.role)) {
    redirect("/unauthorized");
  }
  return user;
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export function getRoleRedirectPath(role: UserRole): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "/admin";
    case "SUGG_COUNSELOR":
      return "/counselor";
    case "SUGG_BRANCH_MANAGER":
      return "/sugg-branch";
    case "COLLEGE_ADMIN":
      return "/college";
    case "AGENCY_OWNER":
      return "/agency/owner";
    case "AGENCY_ADMIN":
      return "/agency/admin";
    case "BRANCH_MANAGER":
      return "/branch";
    case "AGENCY_COUNSELOR":
      return "/counselor";
    default:
      return "/login";
  }
}

export function canAccess(
  userRole: UserRole,
  resource: string,
  action: string,
  capabilities: string[] = []
): boolean {
  // Additive per-user grants can unlock a resource/action the role omits.
  if (capabilitiesAllow(capabilities, resource, action)) return true;
  const permissions: Record<UserRole, Record<string, string[]>> = {
    SUPER_ADMIN: {
      "*": ["*"],
    },
    SUGG_COUNSELOR: {
      leads: ["read", "update"],
      students: ["read", "create", "update"],
      student_profile: ["read", "update"],
      lead_notes: ["create", "read"],
      lead_followups: ["create", "read", "update"],
      applications: ["create", "read", "update"],
      whatsapp: ["read", "send"],
      calls: ["create", "read"],
      tasks: ["create", "read", "update"],
    },
    // Sugg Branch Manager — manages agencies & Sugg counselors within own
    // territory. Read-only on agency-owned data; recommend (not approve) on
    // agency onboarding; write only on Sugg-internal counselors and leads.
    SUGG_BRANCH_MANAGER: {
      sugg_branch: ["read"],
      agencies: ["read"],
      agency_recommendations: ["create"],
      sugg_counselors: ["create", "read", "update"],
      leads: ["read", "assign"],
      students: ["read"],
      commissions: ["read"],
      reports: ["read"],
      hierarchy: ["read"],
      notifications: ["read"],
    },
    COLLEGE_ADMIN: {
      college: ["read", "update"],
      courses: ["create", "read", "update", "delete"],
      applications: ["read", "update"],
      commissions: ["read"],
      universities: ["read"],
    },
    AGENCY_OWNER: {
      agency: ["read", "update"],
      branches: ["create", "read", "update", "delete"],
      agency_users: ["create", "read", "update", "delete"],
      referrals: ["create", "read", "update"],
      leads: ["create", "read", "update", "assign"],
      commissions: ["read"],
      reports: ["read"],
      hierarchy: ["read"],
      teams: ["create", "read", "update", "delete"],
      students: ["read", "create", "update"],
      student_profile: ["read", "update"],
    },
    AGENCY_ADMIN: {
      agency: ["read"],
      branches: ["create", "read", "update"],
      agency_users: ["create", "read", "update"],
      referrals: ["create", "read", "update"],
      leads: ["create", "read", "update", "assign"],
      commissions: ["read"],
      reports: ["read"],
      hierarchy: ["read"],
      teams: ["create", "read", "update"],
      students: ["read", "create", "update"],
      student_profile: ["read", "update"],
    },
    BRANCH_MANAGER: {
      branch: ["read", "update"],
      agency_users: ["create", "read", "update"],
      students: ["read", "create", "update"],
      student_profile: ["read", "update"],
      leads: ["create", "read", "update", "assign"],
      commissions: ["read"],
      reports: ["read"],
      tasks: ["create", "read", "update"],
      hierarchy: ["read"],
      teams: ["create", "read", "update"],
    },
    AGENCY_COUNSELOR: {
      referrals: ["create", "read"],
      students: ["create", "read", "update"],
      student_profile: ["read", "update"],
      leads: ["create", "read", "update"],
      commissions: ["read"],
    },
  };

  const rolePermissions = permissions[userRole];
  if (!rolePermissions) return false;

  // Super admin has all access
  if (rolePermissions["*"]?.[0] === "*") return true;

  const resourcePerms = rolePermissions[resource] || [];
  return resourcePerms.includes(action) || resourcePerms.includes("*");
}
