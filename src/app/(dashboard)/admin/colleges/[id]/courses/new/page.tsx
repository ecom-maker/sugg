import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CourseForm } from "@/components/college/course-form";

export const metadata: Metadata = { title: "Add Course" };

export default async function AdminCourseNewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["SUPER_ADMIN"]);
  const { id } = await params;

  const college = await prisma.college.findUnique({ where: { id }, select: { name: true } });
  if (!college) notFound();

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <Link
        href={`/admin/colleges/${id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="w-4 h-4" /> Back to college
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Add Course</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {college.name} — add a course with fees, duration, seats and agency commission.
        </p>
      </div>
      <CourseForm collegeId={id} redirectTo={`/admin/colleges/${id}`} />
    </div>
  );
}
