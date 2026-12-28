import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getHierarchyScope } from "@/lib/hierarchy-scope";
import { getAgencyLeadWhere } from "@/lib/agency-access";
import { AgencyLeadActions } from "@/components/agency/agency-lead-actions";
import { LeadDetailView, leadDetailInclude } from "@/components/leads/counselor-lead-detail-view";
import { resolveAuditNames } from "@/lib/audit-names";

export const metadata: Metadata = { title: "Lead" };

export default async function AgencyLeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole([
    "AGENCY_OWNER",
    "AGENCY_ADMIN",
    "BRANCH_MANAGER",
    "AGENCY_COUNSELOR",
  ]);
  const { id } = await params;

  // Scope guard: only leads the user may see.
  const scopeWhere = await getAgencyLeadWhere(user);
  const lead = await prisma.lead.findFirst({
    where: { id, ...scopeWhere } as never,
    include: leadDetailInclude,
  });
  if (!lead) notFound();

  const canEdit =
    user.role === "AGENCY_OWNER" || user.role === "AGENCY_ADMIN" || user.role === "BRANCH_MANAGER";

  const history = await prisma.auditLog.findMany({
    where: { resource: "lead", resourceId: id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, action: true, oldValue: true, newValue: true, createdAt: true, user: { select: { fullName: true, email: true } } },
  });
  const nameMap = await resolveAuditNames(history);

  // Counselor options for reassignment (owner/admin: whole agency; branch
  // manager: own branch). Counselors cannot reassign.
  const scope = await getHierarchyScope(user);
  let counselors: { id: string; name: string }[] = [];
  if (canEdit && scope.agencyId) {
    const members = await prisma.agencyUser.findMany({
      where: {
        agencyId: scope.agencyId,
        status: "ACTIVE",
        ...(user.role === "BRANCH_MANAGER" ? { branchId: scope.branchId } : {}),
        user: { role: { in: ["AGENCY_COUNSELOR", "BRANCH_MANAGER"] } },
      },
      select: { user: { select: { id: true, fullName: true } } },
    });
    counselors = members.map((m) => ({ id: m.user.id, name: m.user.fullName }));
  }

  return (
    <LeadDetailView
      lead={lead}
      history={history}
      nameMap={nameMap}
      canEdit={canEdit}
      leadsHref="/agency/leads"
      headerExtra={
        <AgencyLeadActions
          leadId={lead.id}
          currentAssigneeId={lead.assignedToId ?? null}
          counselors={counselors}
          canAssign={canEdit}
        />
      }
    />
  );
}
