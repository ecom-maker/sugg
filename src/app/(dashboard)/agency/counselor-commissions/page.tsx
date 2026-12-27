import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getHierarchyScope } from "@/lib/hierarchy-scope";
import { computeCounselorCut, describeCounselorRule } from "@/lib/counselor-commission";
import {
  CounselorCommissionManager,
  type CounselorRow,
} from "@/components/agency/counselor-commission-manager";

export const metadata: Metadata = { title: "Counselor Commissions" };

export default async function CounselorCommissionsPage() {
  const user = await requireRole([
    "AGENCY_OWNER",
    "AGENCY_ADMIN",
    "BRANCH_MANAGER",
    "AGENCY_COUNSELOR",
    "SUPER_ADMIN",
  ]);

  const scope = await getHierarchyScope(user);
  const agencyId = scope.agencyId;

  if (!agencyId) {
    return (
      <div className="p-6 space-y-2">
        <h1 className="text-2xl font-bold">Counselor Commissions</h1>
        <p className="text-muted-foreground text-sm">No agency is linked to your account.</p>
      </div>
    );
  }

  const canManage = user.role === "AGENCY_OWNER" || user.role === "AGENCY_ADMIN" || user.role === "SUPER_ADMIN";

  // Which counselors this user may see.
  const memberWhere =
    user.role === "AGENCY_COUNSELOR"
      ? { agencyId, userId: user.id }
      : user.role === "BRANCH_MANAGER"
        ? { agencyId, branchId: scope.branchId ?? undefined, user: { role: "AGENCY_COUNSELOR" as const } }
        : { agencyId, user: { role: "AGENCY_COUNSELOR" as const } };

  const [members, rules] = await Promise.all([
    prisma.agencyUser.findMany({
      where: memberWhere,
      select: { user: { select: { id: true, fullName: true } } },
      orderBy: { user: { fullName: "asc" } },
    }),
    prisma.counselorCommissionRule.findMany({ where: { agencyId } }),
  ]);

  const counselors = members.map((m) => ({ id: m.user.id, name: m.user.fullName }));
  const defaultRule = rules.find((r) => r.counselorId === null) ?? null;
  const ruleByCounselor = new Map(rules.filter((r) => r.counselorId).map((r) => [r.counselorId as string, r]));

  const counselorIds = counselors.map((c) => c.id);
  const txns = counselorIds.length
    ? await prisma.commissionTransaction.findMany({
        where: { agencyId, counselorId: { in: counselorIds } },
        select: { counselorId: true, commissionAmount: true, tuitionAmount: true, status: true },
      })
    : [];

  const rows: CounselorRow[] = counselors.map((c) => {
    const own = ruleByCounselor.get(c.id) ?? null;
    const eff = own ?? defaultRule;
    let earned = 0;
    let pending = 0;
    if (eff) {
      for (const t of txns) {
        if (t.counselorId !== c.id) continue;
        const cut = computeCounselorCut(eff.basis, Number(eff.value), Number(t.commissionAmount), Number(t.tuitionAmount));
        if (t.status === "PAID") earned += cut;
        else pending += cut;
      }
    }
    return {
      counselorId: c.id,
      name: c.name,
      ruleId: own?.id ?? null,
      basis: own?.basis ?? null,
      value: own ? Number(own.value) : null,
      effectiveLabel: eff
        ? `${describeCounselorRule(eff.basis, Number(eff.value))}${own ? "" : " (default)"}`
        : "No commission set",
      earned,
      pending,
    };
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Counselor Commissions</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {canManage
            ? "Set how much each counselor earns per admission, and track their earnings. Applies to this agency only."
            : "Your commission rate and earnings."}
        </p>
      </div>

      <CounselorCommissionManager
        canManage={canManage}
        defaultRule={{
          ruleId: defaultRule?.id ?? null,
          basis: defaultRule?.basis ?? null,
          value: defaultRule ? Number(defaultRule.value) : null,
        }}
        rows={rows}
      />
    </div>
  );
}
