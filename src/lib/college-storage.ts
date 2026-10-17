import { createAdminClient } from "@/lib/supabase/server";

// College documents (brochures, prospectus, etc.) live in the private "documents"
// bucket and are served through short-lived signed URLs — mirrors student-storage.
const BUCKET = process.env.SUPABASE_STORAGE_BUCKET_DOCUMENTS ?? "documents";
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const MAX_SIZE = 20 * 1024 * 1024; // 20 MB — brochures are often image-heavy PDFs.

export function validateCollegeDocument(file: { type: string; size: number }): string | null {
  if (!ALLOWED_MIME.has(file.type)) {
    return "File type not allowed. Use PDF, JPG, PNG, or DOCX.";
  }
  if (file.size > MAX_SIZE) {
    return "File exceeds 20 MB limit.";
  }
  return null;
}

export function getCollegeBrochurePath(collegeId: string, documentId: string, filename: string): string {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${collegeId}/brochures/${documentId}/${safe}`;
}

export async function uploadCollegeDocument(
  path: string,
  file: Buffer,
  mimeType: string
): Promise<{ path: string } | { error: string }> {
  const supabase = await createAdminClient();
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: mimeType,
    upsert: false,
  });
  if (error) return { error: error.message };
  return { path };
}

export async function getSignedCollegeDocumentUrl(path: string, expiresIn = 300): Promise<string | null> {
  const supabase = await createAdminClient();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function deleteCollegeDocumentFile(path: string): Promise<void> {
  const supabase = await createAdminClient();
  await supabase.storage.from(BUCKET).remove([path]);
}
