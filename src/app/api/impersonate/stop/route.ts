import { NextResponse, type NextRequest } from "next/server";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { auditData } from "@/lib/audit";
import { IMPERSONATE_COOKIE, parseImpersonation } from "@/lib/impersonation";

/**
 * Exit "view as". A GET route (not a server action) so it is always reachable:
 * middleware blocks mutations while impersonating, but safe GETs pass through,
 * guaranteeing the admin can always leave.
 */
export async function GET(req: NextRequest) {
  const store = await cookies();
  const imp = parseImpersonation(store.get(IMPERSONATE_COOKIE)?.value);
  store.delete(IMPERSONATE_COOKIE);

  if (imp) {
    let ipAddress: string | null = null;
    let userAgent: string | null = null;
    try {
      const h = await headers();
      ipAddress = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
      userAgent = h.get("user-agent") ?? null;
    } catch {
      /* ignore */
    }
    await prisma.auditLog
      .create({
        data: {
          ...auditData({
            userId: imp.adminId,
            action: "ADMIN_STOP_IMPERSONATION",
            resource: "user",
            resourceId: imp.targetUserId,
          }),
          ipAddress,
          userAgent,
        },
      })
      .catch(() => {});
  }

  return NextResponse.redirect(new URL("/admin/users", req.url));
}
