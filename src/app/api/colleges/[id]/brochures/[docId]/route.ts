import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSignedCollegeDocumentUrl } from "@/lib/college-storage";

async function canView(collegeId: string) {
  const user = await getAuthUser();
  if (!user) return { error: "Unauthorized", status: 401 as const };
  if (user.role === "SUPER_ADMIN") return { user };
  if (user.role === "COLLEGE_ADMIN") {
    const college = await prisma.college.findFirst({
      where: { id: collegeId, admin: { supabaseId: user.supabaseId } },
      select: { id: true },
    });
    if (college) return { user };
  }
  return { error: "Access denied", status: 403 as const };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  const { id, docId } = await params;
  const access = await canView(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const doc = await prisma.document.findFirst({
    where: { id: docId, collegeId: id, type: "brochure" },
    select: { url: true },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const url = await getSignedCollegeDocumentUrl(doc.url);
  if (!url) return NextResponse.json({ error: "Could not generate URL" }, { status: 500 });
  return NextResponse.json({ url, expiresIn: 300 });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  const { updateCollegeBrochure } = await import("@/actions/college-documents");
  const { id, docId } = await params;
  const formData = await request.formData();
  const result = await updateCollegeBrochure(id, docId, formData);
  if ("error" in result && result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json(result);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  const { deleteCollegeBrochure } = await import("@/actions/college-documents");
  const { id, docId } = await params;
  const result = await deleteCollegeBrochure(id, docId);
  if ("error" in result && result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json(result);
}
