"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAuthUser, getRoleRedirectPath } from "@/lib/auth";
import { auditData } from "@/lib/audit";
import { IMPERSONATE_COOKIE } from "@/lib/impersonation";

/**
 * Begin a READ-ONLY "view as" session as another user. Super Admin only,
 * re-verified on the server. The impersonation itself is read-only (mutations
 * are blocked in middleware); starting it is the admin's own (allowed) action.
 */
export async function startImpersonation(targetUserId: string): Promise<{ error: string } | void> {
  const admin = await getAuthUser();
  // If already impersonating, getAuthUser returns the target (not a Super Admin),
  // so this also prevents nested impersonation.
  if (!admin || admin.role !== "SUPER_ADMIN" || admin.impersonatedBy) {
    return { error: "Not authorized" };
  }
  if (targetUserId === admin.id) return { error: "You can't view as yourself." };

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true },
  });
  if (!target) return { error: "User not found" };

  const store = await cookies();
  store.set(
    IMPERSONATE_COOKIE,
    JSON.stringify({ adminId: admin.id, targetUserId: target.id, startedAt: new Date().toISOString() }),
    { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" }
  );

  let ipAddress: string | null = null;
  let userAgent: string | null = null;
  try {
    const h = await headers();
    ipAddress = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    userAgent = h.get("user-agent") ?? null;
  } catch {
    /* ignore */
  }
  await prisma.auditLog
    .create({
      data: {
        ...auditData({
          userId: admin.id,
          action: "ADMIN_START_IMPERSONATION",
          resource: "user",
          resourceId: target.id,
        }),
        ipAddress,
        userAgent,
      },
    })
    .catch(() => {});

  redirect(getRoleRedirectPath(target.role));
}
