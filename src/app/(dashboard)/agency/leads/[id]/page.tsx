import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getHierarchyScope } from "@/lib/hierarchy-scope";
import { getAgencyLeadWhere } from "@/lib/agency-access";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Mail, Phone, GraduationCap, MapPin, History, Pencil } from "lucide-react";
import { AgencyLeadActions } from "@/components/agency/agency-lead-actions";
import { LeadActions } from "@/components/leads/lead-actions";
import { ChangeHistory } from "@/components/shared/change-history";
import { Student360View } from "@/components/students/student-360-view";
import { EditableInfoTile } from "@/components/leads/editable-info-tile";
import { resolveAuditNames } from "@/lib/audit-names";
import type { LeadStatus } from "@/types";

export const metadata: Metadata = { title: "Lead" };

const label = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase());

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
    include: {
      student: true,
      assignedTo: { select: { id: true, fullName: true } },
      branch: { select: { branchName: true } },
      statusHistory: {
        orderBy: { createdAt: "desc" },
        include: { changedBy: { select: { fullName: true } } },
      },
      notes: {
        orderBy: { createdAt: "desc" },
        include: { user: { select: { fullName: true } } },
      },
    },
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
  if (
    (user.role === "AGENCY_OWNER" || user.role === "AGENCY_ADMIN" || user.role === "BRANCH_MANAGER") &&
    scope.agencyId
  ) {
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
    <div className="p-6 space-y-6">
      <Button variant="ghost" size="sm" asChild className="gap-2 -ml-2">
        <Link href="/agency/leads">
          <ArrowLeft className="w-4 h-4" /> Back to Leads
        </Link>
      </Button>

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{lead.student.name}</h1>
            <Badge>
              {label(lead.status)}
              {lead.status === "COLLEGE_SHORTLISTED" && lead.student.shortlistedCollege
                ? `: ${lead.student.shortlistedCollege}`
                : ""}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {lead.branch?.branchName ?? "Unassigned branch"} ·{" "}
            {lead.assignedTo ? `Assigned to ${lead.assignedTo.fullName}` : "Unassigned"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canEdit && (
            <Button variant="outline" size="sm" asChild className="gap-2">
              <Link href={`/agency/leads/${lead.id}/edit`}>
                <Pencil className="w-4 h-4" /> Edit lead
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-lg border bg-card p-5 space-y-3">
            <h2 className="font-semibold">Student details</h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                  <Phone className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <dt className="text-xs text-muted-foreground">Mobile</dt>
                  <dd className="mt-0.5 text-sm font-medium truncate">{lead.student.mobile}</dd>
                </div>
              </div>
              <EditableInfoTile
                studentId={lead.student.id}
                field="email"
                icon={<Mail className="w-4 h-4 text-muted-foreground" aria-hidden="true" />}
                label="Email"
                value={lead.student.email}
                editValue={lead.student.email}
                canEdit={canEdit}
                href={lead.student.email ? `mailto:${lead.student.email}` : undefined}
                inputType="email"
                placeholder="name@example.com"
                copy
              />
              <EditableInfoTile
                studentId={lead.student.id}
                field="city"
                icon={<MapPin className="w-4 h-4 text-muted-foreground" aria-hidden="true" />}
                label="City"
                value={[lead.student.city, lead.student.country].filter(Boolean).join(", ") || null}
                editValue={lead.student.city}
                canEdit={canEdit}
                placeholder="City"
              />
              <EditableInfoTile
                studentId={lead.student.id}
                field="qualification"
                icon={<GraduationCap className="w-4 h-4 text-muted-foreground" aria-hidden="true" />}
                label="Qualification"
                value={lead.student.qualification}
                editValue={lead.student.qualification}
                canEdit={canEdit}
                placeholder="e.g. 12th / B.Tech"
              />
            </dl>
          </div>

          <div className="rounded-lg border bg-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-muted-foreground" />
              <h2 className="font-semibold">Status history</h2>
            </div>
            {lead.statusHistory.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">No status changes yet.</p>
            ) : (
              <ol className="relative border-l pl-4 space-y-4">
                {lead.statusHistory.map((h) => (
                  <li key={h.id} className="text-sm">
                    <div className="absolute -left-1.5 mt-1 w-3 h-3 rounded-full bg-primary" />
                    <p className="font-medium">
                      {h.fromStatus ? `${label(h.fromStatus)} → ` : ""}
                      {label(h.toStatus)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(h.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}
                      {h.changedBy ? ` · ${h.changedBy.fullName}` : ""}
                    </p>
                    {h.note && <p className="text-xs text-muted-foreground mt-0.5">{h.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>

          <ChangeHistory entries={history} title="Change history" nameMap={nameMap} />

          <div className="rounded-lg border bg-card p-5 space-y-3">
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
              Notes ({lead.notes.length})
            </h2>
            {lead.notes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No notes yet.</p>
            ) : (
              <ul className="space-y-3">
                {lead.notes.map((n) => (
                  <li key={n.id} className="text-sm border-l-2 border-muted pl-3">
                    <p className="whitespace-pre-wrap">{n.content}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {n.user?.fullName ?? "—"} · {new Date(n.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Status &amp; notes</h2>
            <LeadActions
              leadId={lead.id}
              currentStatus={lead.status as LeadStatus}
              shortlistedCollege={lead.student.shortlistedCollege}
              preferredColleges={(lead.student.preferredCollege ?? "").split(",").map((x) => x.trim()).filter(Boolean)}
            />
          </div>
          <AgencyLeadActions
            leadId={lead.id}
            currentAssigneeId={lead.assignedTo?.id ?? null}
            counselors={counselors}
            canAssign={
              user.role === "AGENCY_OWNER" ||
              user.role === "AGENCY_ADMIN" ||
              user.role === "BRANCH_MANAGER"
            }
          />
        </div>
      </div>

      {/* Full student profile (education, documents, timeline, applications, shortlist, consent) */}
      <div className="pt-2 border-t">
        <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-3">
          Full student profile
        </h2>
        <Student360View studentId={lead.student.id} />
      </div>
    </div>
  );
}
