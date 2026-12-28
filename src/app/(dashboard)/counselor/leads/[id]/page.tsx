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

  let lead, history, nameMap, access;
  try {
    lead = await prisma.lead.findUnique({ where: { id }, include: leadDetailInclude });
    if (!lead) notFound();

    access = await resolveLeadAccess(user, lead);
    if (!access.canView) redirect("/counselor/leads");

    history = await prisma.auditLog.findMany({
      where: { resource: "lead", resourceId: id },
      orderBy: { createdAt: "desc" },
      select: { id: true, action: true, oldValue: true, newValue: true, createdAt: true, user: { select: { fullName: true, email: true } } },
    });
    nameMap = await resolveAuditNames(history);
  } catch (err) {
    // `notFound()`/`redirect()` throw control-flow errors — let them propagate.
    const digest = (err as { digest?: string })?.digest;
    if (typeof digest === "string" && (digest === "NEXT_NOT_FOUND" || digest.startsWith("NEXT_REDIRECT"))) throw err;
    // Temporary diagnostic: surface the real data-loading error message.
    return (
      <div className="mx-auto max-w-3xl p-6 space-y-3">
        <h1 className="text-lg font-semibold text-destructive">Lead data error (diagnostic)</h1>
        <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded bg-muted p-3 text-xs">
          {(err as Error)?.stack || String(err)}
        </pre>
      </div>
    );
  }

  return <CounselorLeadDetailView lead={lead} history={history} nameMap={nameMap} canEdit={access.canEdit} />;
}
