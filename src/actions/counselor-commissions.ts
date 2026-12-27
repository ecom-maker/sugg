"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { getHierarchyScope } from "@/lib/hierarchy-scope";
import type { CounselorCommissionBasis } from "@prisma/client";

const BASES: CounselorCommissionBasis[] = ["FIXED", "PERCENT_OF_AGENCY_COMMISSION", "PERCENT_OF_TUITION"];

/** The agency the caller manages (their own; Super Admin may pass one explicitly). */
async function resolveManagedAgencyId(
  user: { role: string },
  explicitAgencyId?: string
): Promise<string | null> {
  if (user.role === "SUPER_ADMIN") return explicitAgencyId ?? null;
  const scope = await getHierarchyScope(user as never);
  return scope.agencyId ?? null;
}

/**
 * Create/update a counselor commission rule for the caller's agency. Owner/Admin
 * (and Super Admin) only. counselorId null = the agency-wide default rule.
 */
export async function setCounselorCommissionRule(input: {
  counselorId: string | null;
  basis: CounselorCommissionBasis;
  value: number;
  agencyId?: string;
}) {
  const user = await requireRole(["AGENCY_OWNER", "AGENCY_ADMIN", "SUPER_ADMIN"]);
  const agencyId = await resolveManagedAgencyId(user, input.agencyId);
  if (!agencyId) return { error: "No agency context for your account" };

  if (!BASES.includes(input.basis)) return { error: "Invalid commission type" };
  if (!Number.isFinite(input.value) || input.value < 0) return { error: "Enter a valid value" };
  if (input.basis !== "FIXED" && input.value > 100) return { error: "Percentage can't exceed 100" };

  if (input.counselorId) {
    const member = await prisma.agencyUser.findFirst({
      where: { userId: input.counselorId, agencyId },
      select: { id: true },
    });
    if (!member) return { error: "That counselor is not in your agency" };
  }

  // Composite unique includes a nullable column, so match manually (Postgres
  // treats NULLs as distinct) to keep a single default per agency.
  const existing = await prisma.counselorCommissionRule.findFirst({
    where: { agencyId, counselorId: input.counselorId },
    select: { id: true, basis: true, value: true },
  });

  if (existing) {
    await prisma.counselorCommissionRule.update({
      where: { id: existing.id },
      data: { basis: input.basis, value: input.value, isActive: true },
    });
  } else {
    await prisma.counselorCommissionRule.create({
      data: { agencyId, counselorId: input.counselorId, basis: input.basis, value: input.value },
    });
  }

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "SET_COUNSELOR_COMMISSION_RULE",
      resource: "counselor_commission_rule",
      resourceId: input.counselorId ?? `${agencyId}:default`,
      newValue: { counselorId: input.counselorId, basis: input.basis, value: input.value },
    },
  });

  revalidatePath("/agency/counselor-commissions");
  return { success: true };
}

/** Remove a counselor commission rule (falls back to the agency default or none). */
export async function removeCounselorCommissionRule(ruleId: string) {
  const user = await requireRole(["AGENCY_OWNER", "AGENCY_ADMIN", "SUPER_ADMIN"]);
  const rule = await prisma.counselorCommissionRule.findUnique({
    where: { id: ruleId },
    select: { id: true, agencyId: true, counselorId: true },
  });
  if (!rule) return { error: "Rule not found" };

  if (user.role !== "SUPER_ADMIN") {
    const scope = await getHierarchyScope(user);
    if (scope.agencyId !== rule.agencyId) return { error: "Unauthorized" };
  }

  await prisma.counselorCommissionRule.delete({ where: { id: ruleId } });
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "REMOVE_COUNSELOR_COMMISSION_RULE",
      resource: "counselor_commission_rule",
      resourceId: rule.counselorId ?? `${rule.agencyId}:default`,
    },
  });

  revalidatePath("/agency/counselor-commissions");
  return { success: true };
}
