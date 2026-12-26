import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { provisionLogin } from "@/lib/agency-auth";
import { logAudit } from "@/lib/audit";
import { normalizeMobileE164 } from "@/lib/mobile-normalize";

function placeholderSupabaseId() {
  return `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * POST /api/admin/agencies/[id]/provision-login
 * Super Admin: (re)issues Supabase login credentials for the agency's owner and
 * manager (Agency Admin), returning a temporary password once. Idempotent —
 * resets the password each time it's called. If the agency has owner/manager
 * contact details but no user accounts yet (e.g. created without a login), those
 * accounts are bootstrapped from the stored details first.
 */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user || user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const agency = await prisma.agency.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      ownerId: true,
      ownerEmail: true,
      ownerName: true,
      ownerMobile: true,
      managerEmail: true,
      managerName: true,
      managerPhone: true,
    },
  });
  if (!agency) return NextResponse.json({ error: "Agency not found" }, { status: 404 });

  // Owner + manager (Agency Admin) are the login-capable staff.
  const loadStaff = () =>
    prisma.agencyUser.findMany({
      where: { agencyId: id, user: { role: { in: ["AGENCY_OWNER", "AGENCY_ADMIN"] } } },
      select: { user: { select: { id: true, email: true, fullName: true, role: true } } },
    });

  let staff = await loadStaff();

  // No user accounts yet — bootstrap them from the agency's stored contact fields.
  if (staff.length === 0) {
    const candidates: { email: string; fullName: string; phone: string | null; role: "AGENCY_OWNER" | "AGENCY_ADMIN" }[] = [];
    if (agency.ownerEmail) {
      candidates.push({ email: agency.ownerEmail, fullName: agency.ownerName || agency.name, phone: agency.ownerMobile, role: "AGENCY_OWNER" });
    }
    if (agency.managerEmail) {
      candidates.push({ email: agency.managerEmail, fullName: agency.managerName || agency.name, phone: agency.managerPhone, role: "AGENCY_ADMIN" });
    }

    if (candidates.length === 0) {
      return NextResponse.json(
        { error: "This agency has no owner or manager email on file. Add an owner email first, then generate the login." },
        { status: 400 }
      );
    }

    for (const c of candidates) {
      await prisma.$transaction(async (tx) => {
        // Reuse an existing user with this email, else create one. provisionLogin
        // links the real Supabase id afterwards, so a placeholder id is fine here.
        let u = await tx.user.findUnique({ where: { email: c.email }, select: { id: true } });
        if (!u) {
          const created = await tx.user.create({
            data: {
              supabaseId: placeholderSupabaseId(),
              email: c.email,
              phone: c.phone ? `+${normalizeMobileE164(c.phone)}` : null,
              fullName: c.fullName,
              role: c.role,
              isActive: true,
            },
            select: { id: true },
          });
          u = created;
        }
        // Make the owner the agency's owner record if it has none.
        if (c.role === "AGENCY_OWNER" && !agency.ownerId) {
          await tx.agency.update({ where: { id }, data: { ownerId: u.id } });
        }
        const link = await tx.agencyUser.findFirst({
          where: { agencyId: id, userId: u.id },
          select: { id: true },
        });
        if (!link) {
          await tx.agencyUser.create({ data: { userId: u.id, agencyId: id, branchId: null, status: "ACTIVE" } });
        }
      });
    }

    staff = await loadStaff();
  }

  if (staff.length === 0) {
    return NextResponse.json(
      { error: "This agency has no owner/admin user to provision a login for." },
      { status: 400 }
    );
  }

  const credentials = [];
  for (const s of staff) {
    // Ensure the app user is active so they can authenticate.
    await prisma.user.update({ where: { id: s.user.id }, data: { isActive: true } });
    const result = await provisionLogin({
      userId: s.user.id,
      email: s.user.email,
      fullName: s.user.fullName,
      role: s.user.role,
    });
    credentials.push(result);
  }

  const anySuccess = credentials.some((c) => c.password);
  await logAudit({
    userId: user.id,
    action: "PROVISION_AGENCY_LOGIN",
    resource: "agency",
    resourceId: id,
    newValue: { emails: credentials.map((c) => c.email), success: anySuccess },
  });

  if (!anySuccess) {
    return NextResponse.json(
      { error: credentials[0]?.error ?? "Could not provision login credentials.", credentials },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, credentials });
}
