import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await canView(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const brochures = await prisma.document.findMany({
    where: { collegeId: id, type: "brochure" },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, createdAt: true },
  });
  return NextResponse.json({ brochures });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { uploadCollegeBrochure } = await import("@/actions/college-documents");
  const { id } = await params;
  const formData = await request.formData();
  const result = await uploadCollegeBrochure(id, formData);
  if ("error" in result && result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json(result);
}
