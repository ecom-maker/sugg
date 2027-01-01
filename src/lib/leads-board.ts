import type { KanbanLead } from "@/components/leads/leads-kanban";
import type { LeadStatus } from "@/types";

/** Minimal row shape the board needs, selectable from any role's lead query. */
export interface BoardLeadRow {
  id: string;
  code: string | null;
  status: string;
  student: { name: string; mobile: string; interestedCourse?: string | null };
  assignedTo?: { fullName: string } | null;
  createdBy?: { fullName: string } | null;
  branch?: { branchName: string } | null;
}

/**
 * Map lead rows to the read-only Kanban board's shape. `hrefBase` is the lead
 * list route for the current role (e.g. "/admin/leads"); each card links to
 * `${hrefBase}/${id}`.
 */
export function toKanbanLeads(rows: BoardLeadRow[], hrefBase: string): KanbanLead[] {
  return rows.map((l) => ({
    id: l.id,
    code: l.code,
    status: l.status as LeadStatus,
    name: l.student.name,
    mobile: l.student.mobile,
    subtitle: l.student.interestedCourse ?? null,
    assignedTo: l.assignedTo?.fullName ?? l.createdBy?.fullName ?? l.branch?.branchName ?? null,
    href: `${hrefBase}/${l.id}`,
  }));
}
