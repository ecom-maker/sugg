import { prisma } from "@/lib/prisma";

// Audit-log value keys that hold entity IDs, grouped by which table resolves them.
const USER_KEYS = [
  "assignedToId",
  "changedById",
  "approvedById",
  "managerId",
  "userId",
  "referredById",
  "reassignedToId",
  "createdById",
];
const AGENCY_BRANCH_KEYS = ["branchId"];
const AGENCY_KEYS = ["agencyId"];
const SUGG_BRANCH_KEYS = ["suggBranchId"];
const COLLEGE_KEYS = ["collegeId"];

type AuditValues = { oldValue?: unknown; newValue?: unknown };

/**
 * Scans audit-log entries for entity-ID values (branchId, assignedToId, agencyId, …)
 * and returns an { id -> human name } map, so change history can show names, not IDs.
 */
export async function resolveAuditNames(entries: AuditValues[]): Promise<Record<string, string>> {
  const userIds = new Set<string>();
  const agencyBranchIds = new Set<string>();
  const agencyIds = new Set<string>();
  const suggBranchIds = new Set<string>();
  const collegeIds = new Set<string>();

  const collect = (obj: unknown) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (typeof v !== "string" || !v) continue;
      if (USER_KEYS.includes(k)) userIds.add(v);
      else if (AGENCY_BRANCH_KEYS.includes(k)) agencyBranchIds.add(v);
      else if (AGENCY_KEYS.includes(k)) agencyIds.add(v);
      else if (SUGG_BRANCH_KEYS.includes(k)) suggBranchIds.add(v);
      else if (COLLEGE_KEYS.includes(k)) collegeIds.add(v);
    }
  };
  for (const e of entries) {
    collect(e.oldValue);
    collect(e.newValue);
  }

  const map: Record<string, string> = {};
  const [users, agencyBranches, agencies, suggBranches, colleges] = await Promise.all([
    userIds.size
      ? prisma.user.findMany({ where: { id: { in: [...userIds] } }, select: { id: true, fullName: true } })
      : [],
    agencyBranchIds.size
      ? prisma.agencyBranch.findMany({ where: { id: { in: [...agencyBranchIds] } }, select: { id: true, branchName: true } })
      : [],
    agencyIds.size
      ? prisma.agency.findMany({ where: { id: { in: [...agencyIds] } }, select: { id: true, name: true } })
      : [],
    suggBranchIds.size
      ? prisma.suggBranch.findMany({ where: { id: { in: [...suggBranchIds] } }, select: { id: true, branchName: true } })
      : [],
    collegeIds.size
      ? prisma.college.findMany({ where: { id: { in: [...collegeIds] } }, select: { id: true, name: true } })
      : [],
  ]);

  for (const u of users) if (u.fullName) map[u.id] = u.fullName;
  for (const b of agencyBranches) map[b.id] = b.branchName;
  for (const a of agencies) map[a.id] = a.name;
  for (const b of suggBranches) map[b.id] = b.branchName;
  for (const c of colleges) map[c.id] = c.name;

  return map;
}
