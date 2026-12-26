import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { Building2, CheckCircle, XCircle, Mail, Phone, Globe, MapPin, User, BookOpen, FileText, Pencil, Home, Plus } from "lucide-react";
import Link from "next/link";
import { CollegeApprovalActions } from "@/components/college/approval-actions";
import { CollegeChangeHistory } from "@/components/college/change-history";
import { CollegeBrochures } from "@/components/college/college-brochures";

export const metadata: Metadata = { title: "College Details" };

export default async function AdminCollegeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["SUPER_ADMIN"]);
  const { id } = await params;

  const college = await prisma.college.findUnique({
    where: { id },
    include: {
      admin: { select: { fullName: true, email: true, isActive: true } },
      _count: { select: { courses: true, applications: true, commissions: true } },
    },
  });

  if (!college) notFound();

  const recentApps = await prisma.application.findMany({
    where: { collegeId: id },
    orderBy: { createdAt: "desc" },
    take: 5,
    include: { student: { select: { name: true } }, course: { select: { name: true } } },
  });

  const courses = await prisma.course.findMany({
    where: { collegeId: id },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    select: {
      id: true, name: true, degreeType: true, duration: true, totalFee: true, annualFee: true, isActive: true,
      commissionType: true, commissionValue: true, commissionCurrency: true,
    },
  });

  const CURRENCY_SYMBOLS: Record<string, string> = { INR: "₹", USD: "$", AED: "AED ", GBP: "£", EUR: "€", SGD: "S$", AUD: "A$", CAD: "C$" };
  const commissionLabel = (c: (typeof courses)[number]) => {
    if (!c.commissionType) return "—";
    const sym = CURRENCY_SYMBOLS[c.commissionCurrency] ?? `${c.commissionCurrency} `;
    const val = Number(c.commissionValue ?? 0);
    if (c.commissionType === "PERCENTAGE") return `${val}%`;
    if (c.commissionType === "FIXED") return `${sym}${val.toLocaleString("en-IN")}`;
    if (c.commissionType === "SLAB") return "Slab-based";
    return "—";
  };

  // Change history for this college (details edits, status changes, university links).
  const history = await prisma.auditLog.findMany({
    where: { resource: { in: ["College", "college"] }, resourceId: id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true, action: true, oldValue: true, newValue: true, createdAt: true,
      user: { select: { fullName: true, email: true } },
    },
  });

  const money = (v: unknown) => {
    const n = Number(v ?? 0);
    return n > 0 ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n) : "—";
  };

  const STATUS_COLORS: Record<string, string> = {
    PENDING: "bg-yellow-100 text-yellow-700",
    APPROVED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
    SUSPENDED: "bg-orange-100 text-orange-700",
    ARCHIVED: "bg-gray-100 text-gray-600",
  };

  return (
    <div className="p-6 space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-blue-50 flex items-center justify-center">
            <Building2 className="w-7 h-7 text-blue-600" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{college.name}</h1>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${STATUS_COLORS[college.status] ?? ""}`}>
                {college.status}
              </span>
            </div>
            <p className="text-muted-foreground text-sm mt-0.5">{college.officialEmail}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/admin/colleges/${id}/edit`}
            className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-md border bg-card hover:bg-accent transition-colors"
          >
            <Pencil className="w-4 h-4" /> Edit details
          </Link>
          <Link href="/admin/colleges" className="text-sm text-muted-foreground hover:underline">← Back</Link>
        </div>
      </div>

      {/* Verification & Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border bg-card p-4 space-y-2">
          <h3 className="font-semibold text-sm">Verification Status</h3>
          <div className="flex items-center gap-2 text-sm">
            {college.emailVerified
              ? <CheckCircle className="w-4 h-4 text-green-500" />
              : <XCircle className="w-4 h-4 text-red-400" />}
            <span>Email: {college.emailVerified ? "Verified" : "Not Verified"}</span>
          </div>
          {college.approvedAt && (
            <p className="text-xs text-muted-foreground">Approved: {new Date(college.approvedAt).toLocaleDateString("en-IN")}</p>
          )}
          {college.rejectionReason && (
            <p className="text-xs text-red-600">Rejection reason: {college.rejectionReason}</p>
          )}
        </div>

        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold text-sm mb-3">Actions</h3>
          <CollegeApprovalActions
            collegeId={college.id}
            collegeName={college.name}
            currentStatus={college.status}
          />
        </div>
      </div>

      {/* Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border bg-card p-4 space-y-3">
          <h3 className="font-semibold text-sm">College Information</h3>
          <div className="space-y-2 text-sm text-muted-foreground">
            {college.contactPersonName && (
              <div className="flex items-center gap-2"><User className="w-4 h-4" />{college.contactPersonName} {college.contactPersonDesig ? `(${college.contactPersonDesig})` : ""}</div>
            )}
            {college.contactPhone && <div className="flex items-center gap-2"><Phone className="w-4 h-4" />{college.contactPhone}</div>}
            <div className="flex items-center gap-2"><Mail className="w-4 h-4" />{college.officialEmail}</div>
            {college.website && <div className="flex items-center gap-2"><Globe className="w-4 h-4" /><a href={college.website} target="_blank" className="text-primary hover:underline">{college.website}</a></div>}
            {(college.city ?? college.country) && (
              <div className="flex items-center gap-2"><MapPin className="w-4 h-4" />{[college.address, college.city, college.state, college.country].filter(Boolean).join(", ")}</div>
            )}
            <div className="flex items-center gap-2"><Home className="w-4 h-4" />Hostel: {college.hostelAvailable ? "Available" : "Not available"}</div>
          </div>
        </div>

        <div className="rounded-lg border bg-card p-4 space-y-3">
          <h3 className="font-semibold text-sm">Admin User</h3>
          {college.admin ? (
            <div className="space-y-2 text-sm">
              <p className="font-medium">{college.admin.fullName}</p>
              <p className="text-muted-foreground">{college.admin.email}</p>
              <span className={`text-xs px-2 py-0.5 rounded-full ${college.admin.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                {college.admin.isActive ? "Active" : "Inactive"}
              </span>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No admin user linked</p>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Courses", value: college._count.courses, icon: BookOpen },
          { label: "Applications", value: college._count.applications, icon: FileText },
          { label: "Commissions", value: college._count.commissions, icon: FileText },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-lg border bg-card p-4 text-center">
              <Icon className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
              <p className="text-2xl font-bold">{s.value}</p>
              <p className="text-sm text-muted-foreground">{s.label}</p>
            </div>
          );
        })}
      </div>

      {/* Courses */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Courses ({courses.length})</h2>
          <Link
            href={`/admin/colleges/${id}/courses/new`}
            className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-md border bg-card hover:bg-accent transition-colors"
          >
            <Plus className="w-4 h-4" /> Add course
          </Link>
        </div>
        <div className="rounded-lg border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Course</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Degree</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">Duration</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Total Fee</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Commission</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {courses.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                  <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-30" />No courses added for this college yet.
                </td></tr>
              ) : courses.map((c) => (
                <tr key={c.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-muted">{c.degreeType}</span>
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell text-muted-foreground">{c.duration}</td>
                  <td className="px-4 py-3 text-right">{money(c.totalFee ?? c.annualFee)}</td>
                  <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{commissionLabel(c)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${c.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                      {c.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/colleges/${id}/courses/${c.id}/edit`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Applications */}
      {recentApps.length > 0 && (
        <div>
          <h2 className="font-semibold mb-3">Recent Applications</h2>
          <div className="rounded-lg border bg-card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Student</th>
                  <th className="text-left px-4 py-3 font-medium">Course</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="text-left px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentApps.map((app) => (
                  <tr key={app.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">{app.student.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{app.course.name}</td>
                    <td className="px-4 py-3"><span className="text-xs px-2 py-0.5 rounded-full bg-muted">{app.status}</span></td>
                    <td className="px-4 py-3 text-muted-foreground">{new Date(app.createdAt).toLocaleDateString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Brochures */}
      <CollegeBrochures collegeId={college.id} canManage />

      {/* Change history */}
      <CollegeChangeHistory entries={history} />
    </div>
  );
}
