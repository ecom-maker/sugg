"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { auditData } from "@/lib/audit";
import { FEATURE_FLAGS } from "@/lib/feature-flags";

/**
 * Feature-flag admin action. Re-verifies SUPER_ADMIN on the SERVER (never
 * relying on a hidden link), only accepts keys that exist in the code registry,
 * and writes an audit entry (who, what, when, old→new, IP/UA) for every change.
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

/** Turn a feature flag on or off. */
export async function setFeatureFlag(key: string, enabled: boolean): Promise<Result> {
  const admin = await requireSuperAdmin();
  if (!admin) return { error: "Not authorized" };

  const def = FEATURE_FLAGS.find((f) => f.key === key);
  if (!def) return { error: "Unknown feature flag" };

  const meta = await requestMeta();
  try {
    const before = await prisma.featureFlag.findUnique({
      where: { key },
      select: { enabled: true },
    });
    const prevEnabled = before?.enabled ?? def.defaultEnabled;
    if (before && prevEnabled === enabled) {
      return { ok: true }; // already in the desired state
    }

    await prisma.$transaction(async (tx) => {
      await tx.featureFlag.upsert({
        where: { key },
        create: { key, enabled, updatedBy: admin.id },
        update: { enabled, updatedBy: admin.id },
      });
      await tx.auditLog.create({
        data: {
          ...auditData({
            userId: admin.id,
            action: enabled ? "ADMIN_ENABLE_FEATURE_FLAG" : "ADMIN_DISABLE_FEATURE_FLAG",
            resource: "feature_flag",
            resourceId: key,
            oldValue: { enabled: prevEnabled },
            newValue: { enabled },
          }),
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
      });
    });
  } catch {
    return {
      error: "Feature flags aren't set up on this database yet. Run prisma/migrations/add_feature_flags.sql, then try again.",
    };
  }

  revalidatePath("/admin/flags");
  return { ok: true };
}
