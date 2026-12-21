import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

/**
 * GET /api/course-catalog?q=&field=&degreeType=
 * Master catalog of India courses, used to populate the college Add Course
 * picker. Available to any authenticated user.
 *
 * Search ignores case, punctuation and word order so "btec" matches "B.Tech"
 * and "btech ai" matches "B.Tech AI & Medical Imaging". Mirrors the admin
 * college search; the active catalog is small (~750 rows) so matching the
 * punctuation-stripped name in memory is cheap.
 */
const normalize = (s: string | null | undefined) =>
  (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q") ?? "";
  const field = searchParams.get("field") ?? "";
  const degreeType = searchParams.get("degreeType") ?? "";

  const where: Record<string, unknown> = { isActive: true };
  if (field) where.field = field;
  if (degreeType) where.degreeType = degreeType;

  const candidates = await prisma.courseCatalog.findMany({
    where: where as never,
    orderBy: { name: "asc" },
    select: { id: true, name: true, degreeType: true, field: true, duration: true },
  });

  // Require every typed token to appear in the punctuation-stripped name, so
  // "btec" matches "B.Tech" and spacing/order no longer block a match.
  const tokens = q
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean);

  const courses = (
    tokens.length
      ? candidates.filter((c) => {
          const hay = normalize(c.name);
          return tokens.every((t) => hay.includes(t));
        })
      : candidates
  ).slice(0, 50);

  return NextResponse.json({ courses });
}
