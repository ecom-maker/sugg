import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  Clock,
  ExternalLink,
  GitBranch,
  GraduationCap,
  History,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  PhoneCall,
  Shuffle,
  Sparkles,
  StickyNote,
  UserCheck,
  UserPlus,
  XCircle,
} from "lucide-react";
import type { Prisma } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LeadActions } from "@/components/leads/lead-actions";
import { LeadNoteComposer } from "@/components/leads/lead-note-composer";
import { LeadPreferencesCard } from "@/components/leads/lead-preferences-card";
import { LeadPipeline } from "@/components/leads/lead-pipeline";
import { CopyButton } from "@/components/leads/copy-button";
import { EditableInfoTile } from "@/components/leads/editable-info-tile";
import { ExpectedClosingDateRow } from "@/components/leads/expected-closing-date-row";
import { ChangeHistory, type ChangeLogEntry } from "@/components/shared/change-history";
import { Student360View, type ProfileData } from "@/components/students/student-360-view";
import { LeadCommunications } from "@/components/leads/lead-communications";
import { leadStatusClass, leadStatusLabel, type LeadStatus } from "@/types";

export const leadDetailInclude = {
  student: true,
  assignedTo: { select: { fullName: true, email: true } },
  createdBy: { select: { fullName: true, email: true } },
  branch: { select: { branchName: true } },
  suggBranch: { select: { branchName: true } },
  notes: { orderBy: { createdAt: "desc" }, include: { user: { select: { fullName: true } } } },
} satisfies Prisma.LeadInclude;

export type LeadDetail = Prisma.LeadGetPayload<{ include: typeof leadDetailInclude }>;

/* ---------- helpers ---------- */

function humanize(v: string) {
  return v.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?"
  );
}

function fmtDate(d: Date | null | undefined, withTime = false) {
  if (!d) return null;
  return new Date(d).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  });
}

function scoreTone(score: number) {
  if (score >= 70) return { ring: "stroke-green-500", text: "text-green-700 dark:text-green-400", label: "Hot" };
  if (score >= 40) return { ring: "stroke-amber-500", text: "text-amber-700 dark:text-amber-400", label: "Warm" };
  return { ring: "stroke-slate-400", text: "text-muted-foreground", label: "Cold" };
}

/** Circular score indicator (0–100). */
function ScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 20;
  const c = 2 * Math.PI * r;
  const tone = scoreTone(clamped);
  return (
    <div className="flex items-center gap-3" aria-label={`Lead score ${clamped}%, ${tone.label}`} role="img">
      <svg width="52" height="52" viewBox="0 0 52 52" className="-rotate-90" aria-hidden="true">
        <circle cx="26" cy="26" r={r} fill="none" strokeWidth="5" className="stroke-muted" />
        <circle
          cx="26"
          cy="26"
          r={r}
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (clamped / 100) * c}
          className={tone.ring}
        />
      </svg>
      <div className="leading-tight">
        <p className={`text-lg font-semibold ${tone.text}`}>{clamped}%</p>
        <p className="text-xs text-muted-foreground">Score · {tone.label}</p>
      </div>
    </div>
  );
}

/** One icon / label / value row in the sidebar facts list. Shows a muted placeholder when empty. */
function Fact({
  icon: Icon,
  label,
  children,
  empty = "Not set",
}: {
  icon: React.ElementType;
  label: string;
  children?: React.ReactNode;
  empty?: string;
}) {
  const hasValue = children !== null && children !== undefined && children !== "" && children !== false;
  return (
    <div className="flex items-start gap-2 text-sm">
      <Icon className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" aria-hidden="true" />
      <span className="text-muted-foreground min-w-32">{label}</span>
      <span className="min-w-0 break-words">{hasValue ? <span className="font-medium">{children}</span> : <span className="text-muted-foreground">{empty}</span>}</span>
    </div>
  );
}

/** Contact / profile tile in "About the student". */
function InfoTile({
  icon: Icon,
  label,
  value,
  href,
  copy,
}: {
  icon: React.ElementType;
  label: string;
  value?: string | null;
  href?: string;
  copy?: boolean;
}) {
  const v = value?.trim();
  return (
    <div className="flex items-start gap-3 rounded-xl border p-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
        <Icon className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 flex items-center gap-1 text-sm font-medium">
          {v ? (
            <>
              {href ? (
                <a href={href} className="truncate hover:underline underline-offset-4">
                  {v}
                </a>
              ) : (
                <span className="truncate">{v}</span>
              )}
              {copy && <CopyButton value={v} label={`Copy ${label.toLowerCase()}`} />}
            </>
          ) : (
            <span className="font-normal text-muted-foreground">Not provided</span>
          )}
        </dd>
      </div>
    </div>
  );
}

/* ---------- view ---------- */

/**
 * Counselor lead detail layout. Pure render: the route fetches the data and
 * checks access, this component lays it out.
 */
export function CounselorLeadDetailView({
  lead,
  history,
  nameMap,
  canEdit,
  now = new Date(),
  profileData,
  leadsHref = "/counselor/leads",
  whatsappHref,
  headerExtra,
}: {
  lead: LeadDetail;
  history: ChangeLogEntry[];
  nameMap: Record<string, string>;
  canEdit: boolean;
  now?: Date;
  /** Optional pre-fetched student profile for the embedded 360 view. */
  profileData?: ProfileData;
  /** Where the breadcrumb "Leads" link points (role-specific). */
  leadsHref?: string;
  /** Full WhatsApp href for the quick action; when omitted the button is hidden. */
  whatsappHref?: string;
  /** Role-specific control cards rendered in the sidebar, below the status card
   * (e.g. admin branch-assignment, agency counselor reassignment). */
  headerExtra?: React.ReactNode;
}) {
  const access = { canEdit };
  const s = lead.student;
  const status = lead.status as LeadStatus;
  const closingRequired = status !== "ADMISSION_CONFIRMED";
  const closingMissing = closingRequired && !lead.expectedClosingDate;
  const followUpOverdue = !!lead.nextFollowUpAt && lead.nextFollowUpAt < now;
  const assignedName = lead.assignedTo?.fullName ?? lead.assignedTo?.email ?? null;
  const createdByName = lead.createdBy?.fullName ?? lead.createdBy?.email ?? null;
  const branchName = lead.suggBranch?.branchName ?? lead.branch?.branchName ?? null;
  const location = [s.city, s.country].filter(Boolean).join(", ") || null;
  const sourceLabel = humanize(lead.source);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link href={leadsHref} className="hover:text-foreground hover:underline underline-offset-4">
          Leads
        </Link>
        <ChevronRight className="w-4 h-4" aria-hidden="true" />
        <span className="text-foreground font-medium truncate" aria-current="page">{lead.code ?? s.name}</span>
      </nav>

      {/* Hero */}
      <header className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl font-semibold text-primary"
              aria-hidden="true"
            >
              {initials(s.name)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">{s.name}</h1>
                <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${leadStatusClass(status)}`}>
                  {leadStatusLabel(status)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <span className="sr-only">Lead code</span>
                  <span className="font-mono font-medium text-foreground">{lead.code ?? "—"}</span>
                  {lead.code && <CopyButton value={lead.code} label="Copy lead code" />}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="sr-only">Source: </span>
                  {sourceLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>Added {fmtDate(lead.createdAt)}</span>
              </div>
              {/* Quick actions */}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" className="rounded-full gap-1.5" asChild>
                  <a href={`tel:${s.mobile}`}>
                    <PhoneCall className="w-4 h-4" aria-hidden="true" /> Call
                  </a>
                </Button>
                {whatsappHref && (
                  <Button size="sm" variant="outline" className="rounded-full gap-1.5" asChild>
                    <Link href={whatsappHref}>
                      <MessageSquare className="w-4 h-4" aria-hidden="true" /> WhatsApp
                    </Link>
                  </Button>
                )}
                {s.email && (
                  <Button size="sm" variant="outline" className="rounded-full gap-1.5" asChild>
                    <a href={`mailto:${s.email}`}>
                      <Mail className="w-4 h-4" aria-hidden="true" /> Email
                    </a>
                  </Button>
                )}
                <Button size="sm" variant="ghost" className="rounded-full gap-1.5" asChild>
                  <Link href={`/students/${s.id}`}>
                    View full profile <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
          <ScoreRing score={lead.score} />
        </div>
      </header>

      {/* Progress */}
      <LeadPipeline status={status} />

      {/* Callouts */}
      {(s.shortlistedCollege || closingMissing || (status === "LOST" && lead.lostReason)) && (
        <div className="space-y-3">
          {s.shortlistedCollege && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200 px-4 py-3 flex items-center gap-2">
              <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-sm">
                <span className="font-semibold">Shortlisted College:</span> {s.shortlistedCollege}
              </span>
            </div>
          )}
          {closingMissing && (
            <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200 px-4 py-3 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-sm">
                An expected closing date is required until admission is confirmed.{" "}
                {access.canEdit && (
                  <a href="#lead-details" className="font-semibold underline underline-offset-4">
                    Add it
                  </a>
                )}
              </span>
            </div>
          )}
          {status === "LOST" && lead.lostReason && (
            <div className="rounded-2xl border border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200 px-4 py-3 flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-sm">
                <span className="font-semibold">Lost reason:</span> {lead.lostReason}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Body: main + sticky sidebar. Sidebar comes first in the DOM so phones see status first. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] items-start">
        {/* Sidebar */}
        <aside className="space-y-6 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-0" aria-label="Lead status and details">
          <section id="update-status" aria-labelledby="status-heading" className="scroll-mt-6 rounded-2xl border bg-card p-6 shadow-md">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 id="status-heading" className="text-lg font-semibold">Lead status</h2>
                <p className="text-xs text-muted-foreground">Last updated {fmtDate(lead.updatedAt, true)}</p>
              </div>
              <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${leadStatusClass(status)}`}>
                {leadStatusLabel(status)}
              </span>
            </div>
            {access.canEdit ? (
              <LeadActions
                bare
                showNoteComposer={false}
                leadId={lead.id}
                currentStatus={status}
                shortlistedCollege={s.shortlistedCollege}
                preferredColleges={(s.preferredCollege ?? "").split(",").map((x) => x.trim()).filter(Boolean)}
              />
            ) : (
              <p className="text-sm text-muted-foreground">You can view this lead, but you can&apos;t change its status.</p>
            )}
          </section>

          {headerExtra && <div className="space-y-6">{headerExtra}</div>}

          <section id="lead-details" aria-labelledby="details-heading" className="scroll-mt-6 rounded-2xl border bg-card p-6 shadow-sm">
            <h2 id="details-heading" className="text-lg font-semibold mb-4">Lead details</h2>
            <div className="space-y-3">
              <Fact icon={UserCheck} label="Assigned to" empty="Unassigned">{assignedName}</Fact>
              <ExpectedClosingDateRow
                leadId={lead.id}
                value={lead.expectedClosingDate ? lead.expectedClosingDate.toISOString().slice(0, 10) : null}
                required={closingRequired}
                canEdit={access.canEdit}
              />
              <Fact icon={CalendarClock} label="Next follow-up" empty="None scheduled">
                {lead.nextFollowUpAt && (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    {fmtDate(lead.nextFollowUpAt, true)}
                    {followUpOverdue && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">
                        Overdue
                      </span>
                    )}
                  </span>
                )}
              </Fact>
              <Fact icon={CalendarCheck} label="Last contacted" empty="Not yet">{fmtDate(lead.lastContactedAt, true)}</Fact>
              <hr className="!my-4" />
              <Fact icon={Sparkles} label="Source">{sourceLabel}</Fact>
              <Fact icon={Shuffle} label="Assignment">{lead.assignmentRule ? humanize(lead.assignmentRule) : null}</Fact>
              <Fact icon={GitBranch} label="Branch">{branchName}</Fact>
              <Fact icon={UserPlus} label="Created by" empty="System">{createdByName}</Fact>
              <Fact icon={Clock} label="Created">{fmtDate(lead.createdAt, true)}</Fact>
              <Fact icon={History} label="Last updated">{fmtDate(lead.updatedAt, true)}</Fact>
            </div>
          </section>
        </aside>

        {/* Main column */}
        <div className="space-y-6 min-w-0 lg:col-start-1 lg:row-start-1">
          <section aria-labelledby="about-heading" className="rounded-2xl border bg-card p-6 shadow-sm">
            <h2 id="about-heading" className="text-lg font-semibold">About the student</h2>
            <p className="text-sm text-muted-foreground mb-5">Contact and background</p>
            <dl className="grid gap-3 sm:grid-cols-2">
              <InfoTile icon={Phone} label="Mobile" value={s.mobile} href={`tel:${s.mobile}`} copy />
              <EditableInfoTile
                studentId={s.id}
                field="email"
                icon={<Mail className="w-4 h-4 text-muted-foreground" aria-hidden="true" />}
                label="Email"
                value={s.email}
                editValue={s.email}
                canEdit={access.canEdit}
                href={s.email ? `mailto:${s.email}` : undefined}
                inputType="email"
                placeholder="name@example.com"
                copy
              />
              <EditableInfoTile
                studentId={s.id}
                field="city"
                icon={<MapPin className="w-4 h-4 text-muted-foreground" aria-hidden="true" />}
                label="City"
                value={location}
                editValue={s.city}
                canEdit={access.canEdit}
                placeholder="City"
              />
              <EditableInfoTile
                studentId={s.id}
                field="qualification"
                icon={<GraduationCap className="w-4 h-4 text-muted-foreground" aria-hidden="true" />}
                label="Qualification"
                value={s.qualification}
                editValue={s.qualification}
                canEdit={access.canEdit}
                placeholder="e.g. 12th / B.Tech"
              />
            </dl>
          </section>

          <LeadPreferencesCard
            leadId={lead.id}
            canEdit={access.canEdit}
            budget={s.budget != null ? Number(s.budget) : null}
            budgetMin={s.budgetMin != null ? Number(s.budgetMin) : null}
            interestedCourse={s.interestedCourse}
            preferredCollege={s.preferredCollege}
            shortlistedCollege={s.shortlistedCollege}
          />

          {/* Notes & change history */}
          <section id="notes" aria-labelledby="activity-heading" className="scroll-mt-6 rounded-2xl border bg-card p-6 shadow-sm">
            <h2 id="activity-heading" className="text-lg font-semibold mb-4">Activity</h2>
            <Tabs defaultValue="notes">
              <TabsList>
                <TabsTrigger value="notes" className="gap-1.5">
                  <StickyNote className="w-3.5 h-3.5" aria-hidden="true" /> Notes ({lead.notes.length})
                </TabsTrigger>
                <TabsTrigger value="history" className="gap-1.5">
                  <History className="w-3.5 h-3.5" aria-hidden="true" /> Change history ({history.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="notes" className="mt-4 space-y-5">
                {access.canEdit && <LeadNoteComposer leadId={lead.id} />}
                {lead.notes.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-8 text-center">
                    <StickyNote className="mx-auto w-6 h-6 text-muted-foreground" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium">No notes yet</p>
                    <p className="text-sm text-muted-foreground">
                      {access.canEdit ? "Log your first call or conversation above." : "Notes from the team will appear here."}
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-4">
                    {lead.notes.map((n) => {
                      const author = n.user?.fullName ?? "—";
                      return (
                        <li key={n.id} className="flex gap-3">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold"
                            aria-hidden="true"
                          >
                            {initials(author)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm">
                              <span className="font-medium">{author}</span>
                              <span className="text-muted-foreground"> · </span>
                              <time className="text-xs text-muted-foreground" dateTime={new Date(n.createdAt).toISOString()}>
                                {new Date(n.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}
                              </time>
                            </p>
                            <p className="mt-1 whitespace-pre-wrap rounded-xl bg-muted/50 px-3 py-2 text-sm">{n.content}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </TabsContent>

              <TabsContent value="history" className="mt-4">
                <ChangeHistory bare entries={history} title="Change history" nameMap={nameMap} />
              </TabsContent>
            </Tabs>
          </section>

          {/* Full student profile (documents, education, timeline, applications, shortlist, consent) */}
          <section aria-labelledby="profile-heading" className="rounded-2xl border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 id="profile-heading" className="text-lg font-semibold">Full student profile</h2>
                <p className="text-sm text-muted-foreground">Education, documents, timeline, applications, shortlist and consent</p>
              </div>
              <Link href={`/students/${s.id}`} className="text-sm text-primary hover:underline underline-offset-4 whitespace-nowrap">
                Open profile →
              </Link>
            </div>
            <Student360View
              key={`profile-${lead.nextFollowUpAt?.toISOString() ?? "none"}`}
              studentId={s.id}
              embedded
              initialData={profileData}
              noteHref={access.canEdit ? "#notes" : undefined}
              followUpLeadId={access.canEdit ? lead.id : undefined}
            />
          </section>

          {/* WhatsApp chat history & call transcript */}
          <section aria-label="Conversations" className="space-y-6">
            <LeadCommunications
              studentId={s.id}
              mobile={s.mobile}
              mobileNumberNormalized={s.mobileNumberNormalized}
              whatsappId={s.whatsappId}
              leadSource={lead.source}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

// Shared lead-detail layout, used by the counselor, agency and admin lead pages.
export { CounselorLeadDetailView as LeadDetailView };
