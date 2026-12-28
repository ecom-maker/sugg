import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Pencil } from "lucide-react";
import { leadStatusClass, leadStatusLabel, type LeadStatus } from "@/types";
import { ChatScroll } from "./chat-scroll";
import { AssignControls } from "./assign-controls";
import { LeadActions } from "@/components/leads/lead-actions";
import { Student360View } from "@/components/students/student-360-view";
import { EditableField } from "@/components/leads/editable-field";

export const metadata: Metadata = { title: "Student & Lead" };

function money(v: unknown) {
  const n = Number(v ?? 0);
  return n > 0
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n)
    : "—";
}

function fmt(v: unknown): string {
  if (v == null || v === "") return "—";
  if (v instanceof Date) return v.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v).replace(/_/g, " ");
}

function fmtTime(d: Date | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
}

type ChatTurn = { role: "in" | "out"; text: string };

// The chat_history.conversation column is a single plain-text blob with inline
// role labels (e.g. "Student: ... AI: ..."). Split it on those labels into turns.
// Student/User => inbound (left), AI/Assistant/Bot => outbound (right).
function parseConversation(text: string | null | undefined): ChatTurn[] {
  if (!text) return [];
  const re = /\b(Student|User|Human|AI|Assistant|Bot|Agent)\s*:/gi;
  const matches = [...text.matchAll(re)];
  if (matches.length === 0) return [];
  const turns: ChatTurn[] = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const label = m[1].toLowerCase();
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    const body = text.slice(start, end).trim();
    if (!body) continue;
    const outbound = label === "ai" || label === "assistant" || label === "bot" || label === "agent";
    turns.push({ role: outbound ? "out" : "in", text: body });
  }
  return turns;
}

// Call transcripts live on the admission_students row, written by the
// `log_voice_call` Supabase function. call_history_json is one object per call.
type CallSpeakerTurn = { speaker?: string | null; text?: string | null; at?: string | null };
type CallEntry = {
  call_id?: string | null;
  called_at?: string | null;
  duration_sec?: number | null;
  status?: string | null;
  summary?: string | null;
  recording_url?: string | null;
  transcript?: CallSpeakerTurn[] | null;
};

function parseCallHistoryJson(v: unknown): CallEntry[] {
  if (!v) return [];
  let data: unknown = v;
  if (typeof v === "string") {
    try {
      data = JSON.parse(v);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(data)) data = data && typeof data === "object" ? [data] : [];
  return (data as CallEntry[]).filter((e) => e && typeof e === "object");
}

// A transcript line is "outbound" (the Sugg AI / agent side) vs "inbound" (the caller).
function isAgentSpeaker(speaker: string | null | undefined): boolean {
  const s = (speaker ?? "").toLowerCase();
  return /ai|assistant|bot|agent|sugg|system/.test(s);
}

function fmtDuration(sec: number | null | undefined): string {
  if (!sec || sec < 0) return "";
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  return m > 0 ? `${m}m ${r}s` : `${r}s`;
}

function DataTable({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      <table className="w-full text-sm">
        <tbody className="divide-y">
          {rows.map(([label, value]) => (
            <tr key={label} className="hover:bg-muted/30 transition-colors">
              <td className="px-4 py-2.5 font-medium text-muted-foreground w-56 align-top">{label}</td>
              <td className="px-4 py-2.5 break-words">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function AdminLeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["SUPER_ADMIN"]);
  const { id } = await params;

  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      student: true,
      assignedTo: { select: { fullName: true, email: true } },
      createdBy: { select: { fullName: true, email: true } },
      suggBranch: { select: { branchName: true } },
      branch: { select: { branchName: true } },
    },
  });
  if (!lead) notFound();

  const s = lead.student;

  // Options for the "Assign to" dropdowns (Super Admin view).
  const [suggBranchList, agencyBranchList] = await Promise.all([
    prisma.suggBranch.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, branchName: true },
      orderBy: { branchName: "asc" },
    }),
    prisma.agencyBranch.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        branchName: true,
        agency: { select: { name: true, suggBranchId: true } },
      },
      orderBy: [{ agency: { name: "asc" } }, { branchName: "asc" }],
    }),
  ]);
  const suggBranchOptions = suggBranchList.map((b) => ({ id: b.id, label: b.branchName }));
  const agencyBranchOptions = agencyBranchList.map((b) => ({
    id: b.id,
    label: `${b.agency.name} — ${b.branchName}`,
    suggBranchId: b.agency.suggBranchId,
  }));

  // WhatsApp history lives in the `chat_history` table (not a Prisma model),
  // keyed by phone number with no `+`/spaces (e.g. "919846354584"). Match on the
  // last 10 digits so it works regardless of country-code / formatting on either side.
  const phoneCandidates = [s.mobile, s.mobileNumberNormalized, s.whatsappId]
    .map((p) => (p ?? "").replace(/[^0-9]/g, ""))
    .filter((p) => p.length >= 10)
    .map((p) => p.slice(-10));
  const last10 = phoneCandidates[0];

  type ChatRow = {
    phone: string;
    conversation: string | null;
    turns: number | null;
    last_modified: Date | null;
    created_at: Date | null;
  };
  let chatRows: ChatRow[] = [];
  if (last10) {
    chatRows = await prisma.$queryRaw<ChatRow[]>`
      SELECT phone, conversation, turns, last_modified, created_at
      FROM chat_history
      WHERE right(regexp_replace(phone, '[^0-9]', '', 'g'), 10) = ${last10}
      ORDER BY created_at ASC NULLS LAST, last_modified ASC NULLS LAST
    `;
  }
  const chatSessions = chatRows.map((row) => ({
    row,
    turns: parseConversation(row.conversation),
  }));
  const totalTurns = chatSessions.reduce((n, c) => n + c.turns.length, 0);

  // Call transcripts (for VOICE_CALL leads) live on the same admission_students
  // row the lead links to. Read them directly by student id. Wrapped defensively
  // so a missing column never breaks the whole lead page.
  type CallHistoryRow = { call_history: string | null; call_history_json: unknown };
  let callHistoryText = "";
  let callEntries: CallEntry[] = [];
  if (s?.id) {
    try {
      const rows = await prisma.$queryRaw<CallHistoryRow[]>`
        SELECT call_history, call_history_json
        FROM admission_students
        WHERE id = ${s.id}
        LIMIT 1
      `;
      const row = rows[0];
      if (row) {
        callHistoryText = (row.call_history ?? "").trim();
        callEntries = parseCallHistoryJson(row.call_history_json);
      }
    } catch {
      // columns not present / not reachable — treat as no call data
    }
  }
  const hasCallData = callEntries.length > 0 || callHistoryText.length > 0;
  const showCallSection = lead.source === "VOICE_CALL" || hasCallData;
  const callTextTurns = callEntries.length === 0 ? parseConversation(callHistoryText) : [];

  const statusBadge = (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${leadStatusClass(lead.status as LeadStatus)}`}>
      {leadStatusLabel(lead.status as LeadStatus)}
    </span>
  );

  const studentRows: [string, React.ReactNode][] = [
    ["Name", fmt(s.name)],
    ["Mobile", fmt(s.mobile)],
    ["Email", <EditableField key="email" studentId={s.id} field="email" value={s.email} inputType="email" placeholder="name@example.com" />],
    ["City", <EditableField key="city" studentId={s.id} field="city" value={s.city} placeholder="City" />],
    ["Country", fmt(s.country)],
    ["Education level", fmt(s.educationLevel)],
    ["Qualification", <EditableField key="qualification" studentId={s.id} field="qualification" value={s.qualification} placeholder="e.g. 12th / B.Tech" />],
    ["Interested course", fmt(s.interestedCourse)],
    ["Preferred college", fmt(s.preferredCollege)],
    ["Preferred country", fmt(s.preferredCountry)],
    ["Shortlisted college", fmt(s.shortlistedCollege)],
    ["Max fees (budget)", money(s.budget)],
    ["Min fees", money(s.budgetMin)],
    ["Source", fmt(s.source)],
    ["WhatsApp ID", fmt(s.whatsappId)],
    ["Active", fmt(s.isActive)],
    ["Created", fmt(s.createdAt)],
    ["Updated", fmt(s.updatedAt)],
  ];

  const leadRows: [string, React.ReactNode][] = [
    ["Lead code", fmt(lead.code)],
    ["Status", statusBadge],
    ["Source", fmt(lead.source)],
    ["Score", fmt(lead.score)],
    ["Assigned counselor", lead.assignedTo?.fullName ?? "Unassigned"],
    ["Created by", lead.createdBy?.fullName ?? lead.createdBy?.email ?? "—"],
    ["Sugg branch", fmt(lead.suggBranch?.branchName)],
    ["Agency branch", fmt(lead.branch?.branchName)],
    ["Assignment rule", fmt(lead.assignmentRule)],
    ["Last contacted", fmt(lead.lastContactedAt)],
    ["Next follow-up", fmt(lead.nextFollowUpAt)],
    ["Expected closing date", fmt(lead.expectedClosingDate)],
    ["Lost reason", fmt(lead.lostReason)],
    ["Created", fmt(lead.createdAt)],
    ["Updated", fmt(lead.updatedAt)],
  ];

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/admin/leads"><ArrowLeft className="w-4 h-4 mr-2" />Back to leads</Link>
      </Button>

      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-2xl font-bold">{s.name}</h1>
        {statusBadge}
        {lead.code && <span className="font-mono text-sm text-muted-foreground">{lead.code}</span>}
        <AssignControls
          leadId={lead.id}
          suggBranchId={lead.suggBranchId}
          branchId={lead.branchId}
          suggBranches={suggBranchOptions}
          agencyBranches={agencyBranchOptions}
        />
        <Button asChild variant="outline" size="sm" className="ml-auto gap-1.5">
          <Link href={`/admin/leads/${lead.id}/edit`}><Pencil className="w-3.5 h-3.5" /> Edit lead</Link>
        </Button>
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Student details</h2>
        <DataTable rows={studentRows} />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Lead details</h2>
        <DataTable rows={leadRows} />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Status &amp; notes</h2>
        <LeadActions
          leadId={lead.id}
          currentStatus={lead.status as LeadStatus}
          shortlistedCollege={s.shortlistedCollege}
          preferredColleges={[s.preferredCollege, s.shortlistedCollege].filter(Boolean) as string[]}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          WhatsApp chat history{totalTurns > 0 ? ` (${totalTurns})` : ""}
        </h2>
        <div className="rounded-lg border bg-card p-4">
          {chatSessions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No WhatsApp conversation found for this student{last10 ? ` (…${last10})` : " (no phone on file)"}.
            </p>
          ) : (
            <ChatScroll className="max-h-[640px] space-y-6 overflow-y-auto pr-1">
              {chatSessions.map(({ row, turns }, si) => (
                <div key={si} className="space-y-3">
                  {chatSessions.length > 1 && (
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="h-px flex-1 bg-border" />
                      <span>{fmtTime(row.last_modified ?? row.created_at) || `Conversation ${si + 1}`}</span>
                      <span className="h-px flex-1 bg-border" />
                    </div>
                  )}
                  {turns.length === 0 ? (
                    // Fallback: couldn't detect role labels — show the raw transcript faithfully.
                    <pre className="whitespace-pre-wrap break-words rounded-lg bg-muted p-3 text-sm">
                      {row.conversation ?? "[empty conversation]"}
                    </pre>
                  ) : (
                    turns.map((t, ti) => {
                      const outbound = t.role === "out";
                      return (
                        <div key={ti} className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                              outbound ? "rounded-br-sm bg-primary/10" : "rounded-bl-sm bg-muted"
                            }`}
                          >
                            <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                              {outbound ? "Sugg AI" : "Student"}
                            </div>
                            <p className="whitespace-pre-wrap break-words">{t.text}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ))}
            </ChatScroll>
          )}
        </div>
      </section>

      {showCallSection && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Call transcript{callEntries.length > 0 ? ` (${callEntries.length})` : ""}
          </h2>
          <div className="rounded-lg border bg-card p-4">
            {!hasCallData ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No call transcript found for this lead yet.
              </p>
            ) : callEntries.length > 0 ? (
              <ChatScroll className="max-h-[640px] space-y-6 overflow-y-auto pr-1">
                {callEntries.map((call, ci) => {
                  const turns = (call.transcript ?? []).filter((t) => (t?.text ?? "").trim());
                  const header = [fmtTime(call.called_at ? new Date(call.called_at) : null), fmtDuration(call.duration_sec), call.status ? String(call.status).replace(/_/g, " ") : ""]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <div key={call.call_id ?? ci} className="space-y-3">
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="h-px flex-1 bg-border" />
                        <span>{header || `Call ${ci + 1}`}</span>
                        <span className="h-px flex-1 bg-border" />
                      </div>
                      {call.summary && (
                        <p className="rounded-lg bg-muted/60 p-3 text-sm">
                          <span className="font-medium">Summary: </span>
                          {call.summary}
                        </p>
                      )}
                      {turns.length === 0 ? (
                        <p className="py-2 text-center text-xs text-muted-foreground">No transcript captured for this call.</p>
                      ) : (
                        turns.map((t, ti) => {
                          const outbound = isAgentSpeaker(t.speaker);
                          return (
                            <div key={ti} className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
                              <div
                                className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                                  outbound ? "rounded-br-sm bg-primary/10" : "rounded-bl-sm bg-muted"
                                }`}
                              >
                                <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                  {t.speaker ? String(t.speaker) : outbound ? "Sugg AI" : "Caller"}
                                </div>
                                <p className="whitespace-pre-wrap break-words">{t.text}</p>
                              </div>
                            </div>
                          );
                        })
                      )}
                      {call.recording_url && (
                        <a
                          href={call.recording_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block text-xs text-primary underline underline-offset-2"
                        >
                          Listen to recording
                        </a>
                      )}
                    </div>
                  );
                })}
              </ChatScroll>
            ) : (
              // No structured JSON — fall back to the readable call_history text.
              <ChatScroll className="max-h-[640px] space-y-6 overflow-y-auto pr-1">
                {callTextTurns.length === 0 ? (
                  <pre className="whitespace-pre-wrap break-words rounded-lg bg-muted p-3 text-sm">{callHistoryText}</pre>
                ) : (
                  callTextTurns.map((t, ti) => {
                    const outbound = t.role === "out";
                    return (
                      <div key={ti} className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                            outbound ? "rounded-br-sm bg-primary/10" : "rounded-bl-sm bg-muted"
                          }`}
                        >
                          <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                            {outbound ? "Sugg AI" : "Caller"}
                          </div>
                          <p className="whitespace-pre-wrap break-words">{t.text}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </ChatScroll>
            )}
          </div>
        </section>
      )}

      {/* Full student profile (education, documents, timeline, applications, shortlist, consent) */}
      <div className="pt-2 border-t">
        <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-3">
          Full student profile
        </h2>
        <Student360View studentId={s.id} isSuperAdmin />
      </div>
    </div>
  );
}
