import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { canAccessHierarchy, getHierarchyScope } from "@/lib/hierarchy-scope";
import { getNodeMetrics } from "@/lib/hierarchy-metrics";

type TreeLevel = "country" | "state" | "district" | "agency" | "counselor";

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !canAccessHierarchy(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const level = (searchParams.get("level") ?? "country") as TreeLevel;
  const parentId = searchParams.get("parentId");
  const scope = await getHierarchyScope(user);

  try {
    const nodes = await loadTreeLevel(level, parentId, scope);
    const nodesWithMetrics = await Promise.all(
      nodes.map(async (node) => ({
        ...node,
        metrics: await getNodeMetrics(node.type, node.id, scope.agencyId),
        hasChildren: node.hasChildren,
      }))
    );
    return NextResponse.json({ nodes: nodesWithMetrics, level, parentId });
  } catch (err) {
    console.error("[hierarchy/tree]", err);
    return NextResponse.json({ error: "Failed to load tree" }, { status: 500 });
  }
}

async function loadTreeLevel(
  level: TreeLevel,
  parentId: string | null,
  scope: Awaited<ReturnType<typeof getHierarchyScope>>
) {
  switch (level) {
    case "country": {
      const countries = await prisma.country.findMany({
        where: { status: "ACTIVE" },
        orderBy: { countryName: "asc" },
      });
      return countries.map((c) => ({
        id: c.id,
        type: "country" as const,
        label: c.countryName,
        subtitle: c.countryCode,
        hasChildren: true,
      }));
    }

    case "state": {
      if (!parentId) throw new Error("parentId required");
      const states = await prisma.state.findMany({
        where: { countryId: parentId, status: "ACTIVE" },
        orderBy: { stateName: "asc" },
      });
      return states.map((s) => ({
        id: s.id,
        type: "state" as const,
        label: s.stateName,
        subtitle: s.stateCode ?? undefined,
        hasChildren: true,
      }));
    }

    case "district": {
      if (!parentId) throw new Error("parentId required");
      const districts = await prisma.district.findMany({
        where: { stateId: parentId, status: "ACTIVE" },
        orderBy: { districtName: "asc" },
        // Each district maps to a single Sugg branch — surface its name inline.
        include: {
          suggBranches: {
            where: { status: "ACTIVE" },
            select: { branchName: true },
            take: 1,
          },
        },
      });
      return districts.map((d) => ({
        id: d.id,
        type: "district" as const,
        label: d.districtName,
        subtitle: d.suggBranches[0]?.branchName,
        hasChildren: true,
      }));
    }

    // Agencies mapped to the Sugg branch that covers this district.
    case "agency": {
      if (!parentId) throw new Error("parentId required");
      const agencies = await prisma.agency.findMany({
        where: {
          suggBranch: { districtId: parentId },
          approvalStatus: "APPROVED",
          ...(scope.agencyId ? { id: scope.agencyId } : {}),
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true, city: true },
      });
      return agencies.map((a) => ({
        id: a.id,
        type: "agency" as const,
        label: a.name,
        subtitle: a.city ?? undefined,
        hasChildren: true,
      }));
    }

    // Counselors belonging to the agency.
    case "counselor": {
      if (!parentId) throw new Error("parentId required");
      const members = await prisma.agencyUser.findMany({
        where: {
          agencyId: parentId,
          status: "ACTIVE",
          user: { role: "AGENCY_COUNSELOR" },
        },
        include: { user: { select: { id: true, fullName: true, role: true } } },
      });
      return members.map((m) => ({
        id: m.user.id,
        type: "counselor" as const,
        label: m.user.fullName,
        subtitle: m.user.role.replace(/_/g, " "),
        hasChildren: false,
        agencyUserId: m.id,
      }));
    }

    default:
      return [];
  }
}
