"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { auditData } from "@/lib/audit";

/**
 * Admin user-management actions. Every action re-verifies SUPER_ADMIN on the
 * SERVER (never relying on a hidden link), writes an audit entry, and never
 * returns or logs passwords or other secrets.
 */

type Result = { ok: true } | { error: string };

async function requireSuperAdmin() {
  const user = await getAuthUser();
  if (!user || user.role !== "SUPER_ADMIN") return null;
  return user;
}

async function requestMeta() {
  try {
    const h = await headers();
    return {
      ipAddress: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: h.get("user-agent") ?? null,
    };
  } catch {
    return { ipAddress: null, userAgent: null };
  }
}

/** Trigger a Supabase password-reset email to the user's own registered email. */
export async function sendPasswordReset(userId: string): Promise<Result> {
  const admin = await requireSuperAdmin();
  if (!admin) return { error: "Not authorized" };

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  });
  if (!target?.email) return { error: "User not found" };

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { error } = await supabase.auth.resetPasswordForEmail(
    target.email,
    siteUrl ? { redirectTo: `${siteUrl}/reset-password` } : undefined
  );
  if (error) return { error: "Could not send the reset email. Try again." };

  const meta = await requestMeta();
  // No password/token is ever stored — only the fact that a reset was triggered.
  await prisma.auditLog.create({
    data: {
      ...auditData({
        userId: admin.id,
        action: "ADMIN_SEND_PASSWORD_RESET",
        resource: "user",
        resourceId: target.id,
      }),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
  }).catch(() => {});

  revalidatePath(`/admin/users/${userId}`);
  return { ok: true };
}

/** Block (disable login) or unblock a user by toggling users.is_active. */
export async function setUserBlocked(userId: string, blocked: boolean): Promise<Result> {
  const admin = await requireSuperAdmin();
  if (!admin) return { error: "Not authorized" };
  if (userId === admin.id) return { error: "You can't block your own account." };

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, isActive: true },
  });
  if (!target) return { error: "User not found" };

  const nextActive = !blocked;
  if (target.isActive === nextActive) {
    return { ok: true }; // already in the desired state
  }

  const meta = await requestMeta();
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { isActive: nextActive } });
    await tx.auditLog.create({
      data: {
        ...auditData({
          userId: admin.id,
          action: blocked ? "ADMIN_BLOCK_USER" : "ADMIN_UNBLOCK_USER",
          resource: "user",
          resourceId: userId,
          oldValue: { isActive: target.isActive },
          newValue: { isActive: nextActive },
        }),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/users");
  return { ok: true };
}
