"use server";

import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  validateCollegeDocument,
  getCollegeBrochurePath,
  uploadCollegeDocument,
  deleteCollegeDocumentFile,
} from "@/lib/college-storage";

const BROCHURE_TYPE = "brochure";

/**
 * Resolve a college the current user is allowed to manage.
 * Super Admin may manage any college; a College Admin only their own.
 */
async function requireManageableCollege(collegeId: string) {
  const user = await getAuthUser();
  if (!user || !["COLLEGE_ADMIN", "SUPER_ADMIN"].includes(user.role)) {
    return { error: "Unauthorized" as const };
  }
  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    select: { id: true, admin: { select: { supabaseId: true } } },
  });
  if (!college) return { error: "College not found" as const };
  if (user.role === "COLLEGE_ADMIN" && college.admin?.supabaseId !== user.supabaseId) {
    return { error: "Access denied" as const };
  }
  return { user };
}

function revalidate(collegeId: string) {
  revalidatePath("/college/profile");
  revalidatePath(`/admin/colleges/${collegeId}`);
  revalidatePath(`/admin/colleges/${collegeId}/edit`);
}

/** Upload a new brochure for the college. Records who added it. */
export async function uploadCollegeBrochure(collegeId: string, formData: FormData) {
  const ctx = await requireManageableCollege(collegeId);
  if ("error" in ctx) return { error: ctx.error };

  const file = formData.get("file") as File | null;
  const rawName = ((formData.get("name") as string) || file?.name || "Brochure").trim();
  const name = rawName.replace(/\.(pdf|docx|jpe?g|png)$/i, "") || "Brochure";
  if (!file) return { error: "Choose a file to upload" };

  const validation = validateCollegeDocument({ type: file.type, size: file.size });
  if (validation) return { error: validation };

  const documentId = crypto.randomUUID();
  const path = getCollegeBrochurePath(collegeId, documentId, file.name);
  const buffer = Buffer.from(await file.arrayBuffer());

  const upload = await uploadCollegeDocument(path, buffer, file.type);
  if ("error" in upload) return { error: upload.error };

  const doc = await prisma.document.create({
    data: { id: documentId, collegeId, name, url: path, type: BROCHURE_TYPE },
  });

  await prisma.auditLog.create({
    data: {
      userId: ctx.user.id,
      action: "COLLEGE_BROCHURE_ADDED",
      resource: "College",
      resourceId: collegeId,
      newValue: { brochure: name },
    },
  });

  revalidate(collegeId);
  return { success: true, document: { id: doc.id, name: doc.name } };
}

/** Rename an existing brochure and/or replace its file. Records the change. */
export async function updateCollegeBrochure(collegeId: string, documentId: string, formData: FormData) {
  const ctx = await requireManageableCollege(collegeId);
  if ("error" in ctx) return { error: ctx.error };

  const existing = await prisma.document.findFirst({
    where: { id: documentId, collegeId, type: BROCHURE_TYPE },
    select: { id: true, name: true, url: true },
  });
  if (!existing) return { error: "Brochure not found" };

  const file = formData.get("file") as File | null;
  const rawName = (formData.get("name") as string | null)?.trim();
  const nextName = rawName
    ? rawName.replace(/\.(pdf|docx|jpe?g|png)$/i, "")
    : existing.name;

  const data: { name?: string; url?: string } = {};
  if (nextName && nextName !== existing.name) data.name = nextName;

  let oldPathToDelete: string | null = null;
  if (file && file.size > 0) {
    const validation = validateCollegeDocument({ type: file.type, size: file.size });
    if (validation) return { error: validation };
    const newPath = getCollegeBrochurePath(collegeId, documentId, file.name);
    const buffer = Buffer.from(await file.arrayBuffer());
    const upload = await uploadCollegeDocument(newPath, buffer, file.type);
    if ("error" in upload) return { error: upload.error };
    data.url = newPath;
    if (existing.url !== newPath) oldPathToDelete = existing.url;
  }

  if (!data.name && !data.url) return { success: true }; // nothing changed

  await prisma.document.update({ where: { id: documentId }, data });
  if (oldPathToDelete) await deleteCollegeDocumentFile(oldPathToDelete);

  // Record what changed: a rename shows before → after, a file swap is noted.
  const renamed = Boolean(data.name);
  const replaced = Boolean(data.url);
  await prisma.auditLog.create({
    data: {
      userId: ctx.user.id,
      action: replaced && !renamed ? "COLLEGE_BROCHURE_REPLACED" : "COLLEGE_BROCHURE_RENAMED",
      resource: "College",
      resourceId: collegeId,
      oldValue: { brochure: existing.name },
      newValue: {
        brochure: data.name ?? existing.name,
        ...(replaced ? { file: "replaced" } : {}),
      },
    },
  });

  revalidate(collegeId);
  return { success: true };
}

/** Delete a brochure (file + record). Records who removed it. */
export async function deleteCollegeBrochure(collegeId: string, documentId: string) {
  const ctx = await requireManageableCollege(collegeId);
  if ("error" in ctx) return { error: ctx.error };

  const existing = await prisma.document.findFirst({
    where: { id: documentId, collegeId, type: BROCHURE_TYPE },
    select: { id: true, name: true, url: true },
  });
  if (!existing) return { error: "Brochure not found" };

  await prisma.document.delete({ where: { id: documentId } });
  await deleteCollegeDocumentFile(existing.url);

  await prisma.auditLog.create({
    data: {
      userId: ctx.user.id,
      action: "COLLEGE_BROCHURE_REMOVED",
      resource: "College",
      resourceId: collegeId,
      oldValue: { brochure: existing.name },
    },
  });

  revalidate(collegeId);
  return { success: true };
}
