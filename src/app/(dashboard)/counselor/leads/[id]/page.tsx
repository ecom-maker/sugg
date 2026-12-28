import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveLeadAccess } from "@/lib/lead-access";
import { resolveAuditNames } from "@/lib/audit-names";
import { CounselorLeadDetailView, leadDetailInclude } from "@/components/leads/counselor-lead-detail-view";

export const metadata: Metadata = { title: "Lead" };

export default async function CounselorLeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole([
    "SUGG_COUNSELOR", "AGENCY_COUNSELOR", "SUGG_BRANCH_MANAGER", "BRANCH_MANAGER", "SUPER_ADMIN",
  ]);
  const { id } = await params;

  const lead = await prisma.lead.findUnique({ where: { id }, include: leadDetailInclude });
  if (!lead) notFound();

  const access = await resolveLeadAccess(user, lead);
  if (!access.canView) redirect("/counselor/leads");

  const history = await prisma.auditLog.findMany({
    where: { resource: "lead", resourceId: id },
    orderBy: { createdAt: "desc" },
    select: { id: true, action: true, oldValue: true, newValue: true, createdAt: true, user: { select: { fullName: true, email: true } } },
  });
  const nameMap = await resolveAuditNames(history);

  return (
    <CounselorLeadDetailView
      lead={lead}
      history={history}
      nameMap={nameMap}
      canEdit={access.canEdit}
      leadsHref="/counselor/leads"
      whatsappHref={`/counselor/whatsapp?student=${lead.student.id}`}
    />
  );
}
