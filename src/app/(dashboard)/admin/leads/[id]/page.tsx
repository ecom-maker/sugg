import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { leadStatusClass, leadStatusLabel, type LeadStatus } from "@/types";

export const metadata: Metadata = { title: "Student & Lead" };

function money(v: unknown) {
  const n = Number(v ?? 0);
  return n > 0
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n)
    : "—";
}

function fmt(v: unknown): string {
  if (v == null || v === "") return "—";
  if (v instanceof Date) return v.toLocaleString("en-IN");
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v).replace(/_/g, " ");
}

function fmtTime(d: Date | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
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

  const messages = await prisma.whatsappMessage.findMany({
    where: { studentId: s.id },
    orderBy: { createdAt: "asc" },
    include: { sender: { select: { fullName: true } } },
  });

  const statusBadge = (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${leadStatusClass(lead.status as LeadStatus)}`}>
      {leadStatusLabel(lead.status as LeadStatus)}
    </span>
  );

  const studentRows: [string, React.ReactNode][] = [
    ["Name", fmt(s.name)],
    ["Mobile", fmt(s.mobile)],
    ["Email", fmt(s.email)],
    ["City", fmt(s.city)],
    ["Country", fmt(s.country)],
    ["Education level", fmt(s.educationLevel)],
    ["Qualification", fmt(s.qualification)],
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
    <div className="p-6 space-y-6 max-w-4xl">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/admin/leads"><ArrowLeft className="w-4 h-4 mr-2" />Back to leads</Link>
      </Button>

      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-2xl font-bold">{s.name}</h1>
        {statusBadge}
        {lead.code && <span className="font-mono text-sm text-muted-foreground">{lead.code}</span>}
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
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          WhatsApp chat history{messages.length > 0 ? ` (${messages.length})` : ""}
        </h2>
        <div className="rounded-lg border bg-card p-4">
          {messages.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No WhatsApp messages for this student.</p>
          ) : (
            <div className="max-h-[600px] space-y-3 overflow-y-auto pr-1">
              {messages.map((m) => {
                const outbound = m.direction === "OUTBOUND";
                return (
                  <div key={m.id} className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                        outbound ? "rounded-br-sm bg-primary/10" : "rounded-bl-sm bg-muted"
                      }`}
                    >
                      {m.type !== "text" && (
                        <div className="mb-0.5 text-xs font-medium capitalize">{m.type}</div>
                      )}
                      {m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                      {m.mediaUrl && (
                        <a
                          href={m.mediaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs underline"
                        >
                          view media
                        </a>
                      )}
                      {!m.content && !m.mediaUrl && (
                        <p className="italic text-muted-foreground">[empty message]</p>
                      )}
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span>{fmtTime(m.sentAt ?? m.createdAt)}</span>
                        {outbound && (
                          <>
                            <span>·</span>
                            <span>{m.sender?.fullName ?? "Sugg"}</span>
                            <span>·</span>
                            <span className="uppercase">{m.status}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
