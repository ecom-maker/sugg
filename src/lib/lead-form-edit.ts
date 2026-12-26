import { z } from "zod";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { normalizeMobileE164 } from "@/lib/mobile-normalize";

/**
 * Shared schema + writer for the full lead edit form (LeadCaptureForm in edit
 * mode). Used by both the admin and agency edit actions — each handles its own
 * authorization/scope and fetches the lead, then calls applyLeadFormEdit.
 */
export const leadFormEditSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  mobile: z.string().min(10, "Enter a valid mobile number"),
  email: z.string().email().optional().or(z.literal("")),
  city: z.string().optional(),
  qualification: z.string().optional(),
  interestedCourse: z.string().optional(),
  preferredCollege: z.string().optional(),
  budget: z.string().optional(),
  budgetMin: z.string().optional(),
  expectedClosingDate: z.string().optional(),
});

type LeadForEdit = {
  id: string;
  expectedClosingDate: Date | null;
  student: Prisma.StudentGetPayload<object>;
};

export async function applyLeadFormEdit(
  userId: string,
  lead: LeadForEdit,
  formData: FormData,
  revalidatePaths: string[]
): Promise<{ error?: unknown; success?: boolean }> {
  const parsed = leadFormEditSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.flatten().fieldErrors };
  const d = parsed.data;
  const s = lead.student;
  const leadId = lead.id;

  const normalizedMobile = normalizeMobileE164(d.mobile);
  if (d.mobile !== s.mobile) {
    const clash = await prisma.student.findFirst({
      where: { id: { not: s.id }, OR: [{ mobile: d.mobile }, { mobileNumberNormalized: normalizedMobile }] },
      select: { id: true },
    });
    if (clash) return { error: { mobile: ["Another student already uses this mobile number"] } };
  }

  const txt = (v?: string | null) => (v && v.trim() !== "" ? v.trim() : null);
  const num = (v?: string | null) => (v && v.trim() !== "" ? parseFloat(v) : null);
  const studentNext = {
    name: d.name.trim(),
    mobile: d.mobile.trim(),
    mobileNumberNormalized: normalizedMobile,
    email: txt(d.email),
    city: txt(d.city),
    qualification: txt(d.qualification),
    interestedCourse: txt(d.interestedCourse),
    preferredCollege: txt(d.preferredCollege),
    budget: num(d.budget),
    budgetMin: num(d.budgetMin),
  };
  const prevClosing = lead.expectedClosingDate ? lead.expectedClosingDate.toISOString().slice(0, 10) : null;
  const nextClosing = d.expectedClosingDate && d.expectedClosingDate.trim() !== "" ? d.expectedClosingDate : null;

  const oldValue: Record<string, unknown> = {};
  const newValue: Record<string, unknown> = {};
  const diff = (key: string, prev: unknown, next: unknown) => {
    if ((prev ?? null) !== (next ?? null)) {
      oldValue[key] = prev ?? null;
      newValue[key] = next ?? null;
    }
  };
  diff("name", s.name, studentNext.name);
  diff("mobile", s.mobile, studentNext.mobile);
  diff("email", s.email, studentNext.email);
  diff("city", s.city, studentNext.city);
  diff("qualification", s.qualification, studentNext.qualification);
  diff("interestedCourse", s.interestedCourse, studentNext.interestedCourse);
  diff("preferredCollege", s.preferredCollege, studentNext.preferredCollege);
  diff("budget", s.budget != null ? Number(s.budget) : null, studentNext.budget);
  diff("budgetMin", s.budgetMin != null ? Number(s.budgetMin) : null, studentNext.budgetMin);
  diff("expectedClosingDate", prevClosing, nextClosing);

  if (Object.keys(newValue).length === 0) return { success: true };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.student.update({ where: { id: s.id }, data: studentNext });
      await tx.lead.update({
        where: { id: leadId },
        data: { expectedClosingDate: nextClosing ? new Date(nextClosing) : null },
      });
      await tx.auditLog.create({
        data: {
          userId,
          action: "UPDATE_LEAD_DETAILS",
          resource: "lead",
          resourceId: leadId,
          oldValue: oldValue as Prisma.InputJsonValue,
          newValue: newValue as Prisma.InputJsonValue,
        },
      });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { error: { mobile: ["Another student already uses this mobile number"] } };
    }
    return { error: "Could not save the lead" };
  }

  revalidatePaths.forEach((p) => revalidatePath(p));
  return { success: true };
}
