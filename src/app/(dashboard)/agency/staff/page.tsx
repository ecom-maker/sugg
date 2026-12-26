import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Users, Mail, Phone, Plus, Pencil } from "lucide-react";
import { AgencyStaffStatusControl } from "@/components/agency/agency-staff-status-control";

export const metadata: Metadata = { title: "All Staff" };

export default async function AgencyStaffPage() {
  const user = await requireRole(["AGENCY_OWNER", "AGENCY_ADMIN", "SUPER_ADMIN"]);

  const agency = await prisma.agency.findFirst({
    where: {
      OR: [
        { owner: { supabaseId: user.supabaseId } },
        { agencyUsers: { some: { user: { supabaseId: user.supabaseId } } } },
      ],
    },
    include: {
      agencyUsers: {
        include: {
          user: { select: { id: true, fullName: true, email: true, phone: true, role: true, isActive: true } },
          branch: { select: { branchName: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  const staff = agency?.agencyUsers ?? [];

  const canAdd = user.role === "AGENCY_OWNER" || user.role === "SUPER_ADMIN";

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">All Staff</h1>
          <p className="text-muted-foreground text-sm mt-1">{staff.length} team members across all branches</p>
        </div>
        {canAdd && (
          <Button asChild className="gap-2">
            <Link href="/agency/staff/new"><Plus className="w-4 h-4" /> Add Staff</Link>
          </Button>
        )}
      </div>

      <div className="rounded-lg border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Role</th>
              <th className="text-left px-4 py-3 font-medium">Branch</th>
              <th className="text-left px-4 py-3 font-medium">Contact</th>
              <th className="text-left px-4 py-3 font-medium">Status &amp; actions</th>
              {canAdd && <th className="text-right px-4 py-3 font-medium">Edit</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {staff.length === 0 ? (
              <tr><td colSpan={canAdd ? 6 : 5} className="text-center py-12 text-muted-foreground">
                <Users className="w-6 h-6 mx-auto mb-1 opacity-30" />No staff yet
              </td></tr>
            ) : (
              staff.map((au) => {
                const u = au.user;
                return (
                <tr key={u.id} className="hover:bg-muted/30 align-top">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
                        {u.fullName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                      </div>
                      <span className="font-medium">{u.fullName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{u.role.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3">{au.branch?.branchName ?? <span className="text-muted-foreground">Unassigned</span>}</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {u.email && <div className="flex items-center gap-1"><Mail className="w-3 h-3" />{u.email}</div>}
                    {u.phone && <div className="flex items-center gap-1"><Phone className="w-3 h-3" />{u.phone}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <AgencyStaffStatusControl
                      staffUserId={u.id}
                      currentStatus={au.status}
                      variant="inline"
                      disabledReason={u.role === "AGENCY_OWNER" ? "Owner — status can't be changed" : undefined}
                    />
                  </td>
                  {canAdd && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button variant="outline" size="sm" asChild className="gap-1.5">
                        <Link href={`/agency/staff/${u.id}/edit`}>
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </Link>
                      </Button>
                    </td>
                  )}
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
