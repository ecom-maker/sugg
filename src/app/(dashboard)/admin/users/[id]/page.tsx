import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Mail, Phone, Shield, Building2, Clock, LogIn } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UserActions } from "./user-actions";

export const metadata: Metadata = { title: "User" };

const fmt = (d: Date | null | undefined) =>
  d
    ? new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })
    : "—";

const humanRole = (r: string) => r.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase());

function Fact({ icon: Icon, label, children }: { icon: React.ElementType; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-sm font-medium break-words">{children}</dd>
      </div>
    </div>
  );
}

export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireRole(["SUPER_ADMIN"]);
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
      lastLoginAt: true,
      avatarUrl: true,
      ownedAgency: { select: { name: true } },
      agencyUser: { select: { agency: { select: { name: true } }, branch: { select: { branchName: true } } } },
      college: { select: { name: true } },
      collegeUser: { select: { college: { select: { name: true } } } },
      managedSuggBranch: { select: { branchName: true } },
    },
  });
  if (!user) notFound();

  const org =
    user.ownedAgency?.name ??
    (user.agencyUser?.agency
      ? user.agencyUser.branch
        ? `${user.agencyUser.agency.name} — ${user.agencyUser.branch.branchName}`
        : user.agencyUser.agency.name
      : null) ??
    user.college?.name ??
    user.collegeUser?.college?.name ??
    (user.managedSuggBranch ? `Sugg — ${user.managedSuggBranch.branchName}` : null);

  // Activity: things this user did, plus admin actions taken on this account.
  const activity = await prisma.auditLog.findMany({
    where: { OR: [{ userId: id }, { resource: "user", resourceId: id }] },
    orderBy: { createdAt: "desc" },
    take: 40,
    select: { id: true, action: true, resource: true, resourceId: true, createdAt: true, ipAddress: true, userId: true },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/admin/users" className="hover:text-foreground hover:underline underline-offset-4">
          Users
        </Link>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
        <span className="text-foreground">{user.fullName}</span>
      </nav>

      <header className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
              {user.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?"}
            </div>
            <div>
              <h1 className="text-xl font-bold">{user.fullName}</h1>
              <p className="text-sm text-muted-foreground">{humanRole(user.role)}</p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              user.isActive
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
            }`}
          >
            {user.isActive ? "Active" : "Blocked"}
          </span>
        </div>

        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <Fact icon={Mail} label="Email">{user.email}</Fact>
          <Fact icon={Phone} label="Phone">{user.phone ?? "—"}</Fact>
          <Fact icon={Shield} label="Role / Plan">{humanRole(user.role)}</Fact>
          <Fact icon={Building2} label="Organisation">{org ?? "—"}</Fact>
          <Fact icon={Clock} label="Signed up">{fmt(user.createdAt)}</Fact>
          <Fact icon={LogIn} label="Last login">{fmt(user.lastLoginAt)}</Fact>
        </dl>

        <div className="mt-6 border-t pt-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Admin actions</h2>
          <UserActions userId={user.id} blocked={!user.isActive} isSelf={user.id === admin.id} />
          <p className="mt-2 text-xs text-muted-foreground">
            Password reset emails the user a secure link — no password is ever shown here. Every action is recorded in the audit log.
          </p>
        </div>
      </header>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Recent activity</h2>
        <p className="mb-4 text-sm text-muted-foreground">What this user did, and admin actions on this account.</p>
        {activity.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y">
            {activity.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="inline-flex items-center gap-2">
                  <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs">{a.action}</span>
                  <span className="text-muted-foreground">
                    {a.resource}
                    {a.resourceId ? ` · ${a.resourceId.slice(0, 8)}…` : ""}
                    {a.userId !== id ? " · by admin" : ""}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">{fmt(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
