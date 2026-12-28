import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Search, UserCog } from "lucide-react";
import type { Prisma } from "@prisma/client";

export const metadata: Metadata = { title: "Users" };

const fmt = (d: Date | null | undefined) =>
  d
    ? new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })
    : "—";

const humanRole = (r: string) => r.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase());

/** Best-effort organisation label from whichever relation the user belongs to. */
function orgLabel(u: {
  ownedAgency: { name: string } | null;
  agencyUser: { agency: { name: string } | null; branch: { branchName: string } | null } | null;
  college: { name: string } | null;
  collegeUser: { college: { name: string } | null } | null;
  managedSuggBranch: { branchName: string } | null;
}): string | null {
  if (u.ownedAgency) return u.ownedAgency.name;
  if (u.agencyUser?.agency)
    return u.agencyUser.branch
      ? `${u.agencyUser.agency.name} — ${u.agencyUser.branch.branchName}`
      : u.agencyUser.agency.name;
  if (u.college) return u.college.name;
  if (u.collegeUser?.college) return u.collegeUser.college.name;
  if (u.managedSuggBranch) return `Sugg — ${u.managedSuggBranch.branchName}`;
  return null;
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireRole(["SUPER_ADMIN"]);
  const { q } = await searchParams;
  const query = (q ?? "").trim();

  const where: Prisma.UserWhereInput = query
    ? {
        OR: [
          { fullName: { contains: query, mode: "insensitive" } },
          { email: { contains: query, mode: "insensitive" } },
          { phone: { contains: query, mode: "insensitive" } },
        ],
      }
    : {};

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
      lastLoginAt: true,
      ownedAgency: { select: { name: true } },
      agencyUser: { select: { agency: { select: { name: true } }, branch: { select: { branchName: true } } } },
      college: { select: { name: true } },
      collegeUser: { select: { college: { select: { name: true } } } },
      managedSuggBranch: { select: { branchName: true } },
    },
  });

  const total = await prisma.user.count();

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <UserCog className="h-6 w-6" aria-hidden="true" /> Users
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every account on the platform ({total}). Super Admin only.
          </p>
        </div>
        <form className="relative w-full max-w-xs" action="/admin/users" method="get">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search name, email, phone…"
            className="w-full rounded-md border bg-background py-2 pl-9 pr-3 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Search users"
          />
        </form>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-3 text-left font-medium">User</th>
              <th className="px-4 py-3 text-left font-medium">Role / Plan</th>
              <th className="px-4 py-3 text-left font-medium">Organisation</th>
              <th className="px-4 py-3 text-left font-medium">Signed up</th>
              <th className="px-4 py-3 text-left font-medium">Last login</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-muted-foreground">
                  {query ? `No users match “${query}”.` : "No users yet."}
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="transition-colors hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link href={`/admin/users/${u.id}`} className="font-medium hover:underline underline-offset-4">
                      {u.fullName}
                    </Link>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
                      {humanRole(u.role)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{orgLabel(u) ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{fmt(u.createdAt)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{fmt(u.lastLoginAt)}</td>
                  <td className="px-4 py-3">
                    {u.isActive ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-red-500" /> Blocked
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {users.length >= 200 && (
        <p className="text-xs text-muted-foreground">Showing the first 200 matches. Refine your search to narrow the list.</p>
      )}
    </div>
  );
}
