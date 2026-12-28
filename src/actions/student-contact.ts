"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { requireStudentAccess, canWriteStudent } from "@/lib/student-scope";
import { logStudentAction } from "@/lib/student-audit";

/**
 * Update a student's contact/background fields (email, city, qualification) from
 * the lead pages. Student-scoped: super admin, the owning agency, the assigned
 * counselor, or the student's branch manager may edit.
 *
 * Kept in its own thin "use server" module (prisma + auth + student-scope +
 * audit only) so the inline editors, which are client components, don't pull the
 * heavier student-profile action graph (storage/supabase-server/notifications)
 * into their reference resolution.
 */
export async function updateStudentContact(
  studentId: string,
  input: { email?: string | null; city?: string | null; qualification?: string | null }
) {
  const user = await getAuthUser();
  if (!user || !canWriteStudent(user.role)) return { error: "Unauthorized" };

  const access = await requireStudentAccess(user, studentId, "write");
  if ("error" in access) return { error: access.error };
  const student = access.student;

  const data: Record<string, unknown> = {};
  const oldValue: Record<string, unknown> = {};
  const newValue: Record<string, unknown> = {};

  if (input.email !== undefined) {
    const next = input.email?.trim() || null;
    if (next && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) return { error: "Enter a valid email address" };
    if (next !== (student.email || null)) {
      data.email = next;
      oldValue.email = student.email;
      newValue.email = next;
    }
  }
  if (input.city !== undefined) {
    const next = input.city?.trim() || null;
    if (next !== (student.city || null)) {
      data.city = next;
      oldValue.city = student.city;
      newValue.city = next;
    }
  }
  if (input.qualification !== undefined) {
    const next = input.qualification?.trim() || null;
    if (next !== (student.qualification || null)) {
      data.qualification = next;
      oldValue.qualification = student.qualification;
      newValue.qualification = next;
    }
  }

  if (Object.keys(data).length === 0) return { success: true };

  await prisma.student.update({ where: { id: studentId }, data });
  await logStudentAction(
    user.id,
    "UPDATE_STUDENT_CONTACT",
    studentId,
    oldValue as Prisma.InputJsonValue,
    newValue as Prisma.InputJsonValue
  );

  revalidatePath(`/students/${studentId}`);
  const leadId = student.leads[0]?.id;
  if (leadId) {
    revalidatePath(`/counselor/leads/${leadId}`);
    revalidatePath(`/agency/leads/${leadId}`);
    revalidatePath(`/admin/leads/${leadId}`);
  }
  return { success: true };
}
