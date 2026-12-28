import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveAuditNames } from "@/lib/audit-names";
import { LeadDetailView, leadDetailInclude } from "@/components/leads/counselor-lead-detail-view";
import { AssignControls } from "./assign-controls";

export const metadata: Metadata = { title: "Student & Lead" };

export default async function AdminLeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["SUPER_ADMIN"]);
  const { id } = await params;

  const lead = await prisma.lead.findUnique({ where: { id }, include: leadDetailInclude });
  if (!lead) notFound();

  const history = await prisma.auditLog.findMany({
    where: { resource: "lead", resourceId: id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, action: true, oldValue: true, newValue: true, createdAt: true, user: { select: { fullName: true, email: true } } },
  });
  const nameMap = await resolveAuditNames(history);

  // Options for the Super Admin "Assign to" dropdowns.
  const [suggBranchList, agencyBranchList] = await Promise.all([
    prisma.suggBranch.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, branchName: true },
      orderBy: { branchName: "asc" },
    }),
    prisma.agencyBranch.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, branchName: true, agency: { select: { name: true, suggBranchId: true } } },
      orderBy: [{ agency: { name: "asc" } }, { branchName: "asc" }],
    }),
  ]);
  const suggBranchOptions = suggBranchList.map((b) => ({ id: b.id, label: b.branchName }));
  const agencyBranchOptions = agencyBranchList.map((b) => ({
    id: b.id,
    label: `${b.agency.name} — ${b.branchName}`,
    suggBranchId: b.agency.suggBranchId,
  }));

  return (
    <LeadDetailView
      lead={lead}
      history={history}
      nameMap={nameMap}
      canEdit
      leadsHref="/admin/leads"
      headerExtra={
        <AssignControls
          leadId={lead.id}
          suggBranchId={lead.suggBranchId}
          branchId={lead.branchId}
          suggBranches={suggBranchOptions}
          agencyBranches={agencyBranchOptions}
        />
      }
    />
  );
}
