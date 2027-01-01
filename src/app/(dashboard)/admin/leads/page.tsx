import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Plus, Filter } from "lucide-react";
import Link from "next/link";
import { leadStatusClass, leadStatusLabel, type LeadStatus } from "@/types";
import { LeadsViewSwitch } from "@/components/leads/leads-view-switch";
import { toKanbanLeads } from "@/lib/leads-board";

export const metadata: Metadata = { title: "Students & Leads" };

export default async function AdminLeadsPage() {
  await requireRole(["SUPER_ADMIN"]);

  const leads = await prisma.lead.findMany({
    take: 50,
    orderBy: { createdAt: "desc" },
    include: {
      student: { select: { name: true, email: true, mobile: true } },
      createdBy: { select: { fullName: true, email: true } },
    },
  });

  const boardLeads = toKanbanLeads(
    await prisma.lead.findMany({
      take: 500,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        code: true,
        status: true,
        student: { select: { name: true, mobile: true, interestedCourse: true } },
        assignedTo: { select: { fullName: true } },
        createdBy: { select: { fullName: true } },
      },
    }),
    "/admin/leads"
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Students & Leads</h1>
          <p className="text-muted-foreground text-sm mt-1">{leads.length} total leads</p>
        </div>
        <Button asChild>
          <Link href="/admin/leads/new"><Plus className="w-4 h-4 mr-2" />Add Lead</Link>
        </Button>
      </div>

      <LeadsViewSwitch boardLeads={boardLeads}>
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search leads..." className="pl-9" />
        </div>
        <Button variant="outline"><Filter className="w-4 h-4 mr-2" />Filter</Button>
      </div>

      <div className="rounded-lg border bg-card overflow-hidden mt-4">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Student</th>
              <th className="text-left px-4 py-3 font-medium">Contact</th>
              <th className="text-left px-4 py-3 font-medium">Source</th>
              <th className="text-left px-4 py-3 font-medium">Created By</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="text-left px-4 py-3 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {leads.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">No leads yet</td></tr>
            ) : (
              leads.map((lead) => (
                <tr key={lead.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <Link href={`/admin/leads/${lead.id}`} className="group block">
                      <div className="font-medium text-primary group-hover:underline">{lead.student.name}</div>
                      {lead.code && <div className="font-mono text-xs text-muted-foreground">{lead.code}</div>}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <div>{lead.student.email ?? "—"}</div>
                    <div>{lead.student.mobile}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{lead.source}</td>
                  <td className="px-4 py-3">{lead.createdBy?.fullName ?? lead.createdBy?.email ?? <span className="text-muted-foreground">—</span>}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${leadStatusClass(lead.status as LeadStatus)}`}>
                      {leadStatusLabel(lead.status as LeadStatus)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(lead.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      </LeadsViewSwitch>
    </div>
  );
}
