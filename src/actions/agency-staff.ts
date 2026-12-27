"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole, getAuthUser } from "@/lib/auth";
import { getSuggBranchScope } from "@/lib/sugg-branch-scope";
import { provisionLogin } from "@/lib/agency-auth";
import { diffFields, recordChange } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { OWNER_ASSIGNABLE_ROLES, type AgencyAssignableRole } from "@/lib/agency-roles";

interface CreateAgencyStaffInput {
  fullName: string;
  email: string;
  phone?: string | null;
  role: string;
  branchId?: string | null;
  /** When provided use this exact login password; blank/omitted → temp generated. */
  password?: string;
}

/**
 * Create a staff member for the acting owner's agency and provision their login.
 * Agency Owner (or Super Admin) only. Returns the temporary password once when
 * one was generated, and whether a reset email was sent.
 */
export async function createAgencyStaff(input: CreateAgencyStaffInput) {
  const actor = await requireRole(["AGENCY_OWNER", "SUPER_ADMIN"]);

  const agency = await prisma.agency.findFirst({
    where: { owner: { supabaseId: actor.supabaseId } },
    select: { id: true },
  });
  if (!agency) return { error: "No agency is linked to your account" };

  const role = input.role as AgencyAssignableRole;
  if (!OWNER_ASSIGNABLE_ROLES.includes(role)) {
    return { error: "You can't assign that role" };
  }

  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone?.trim() || null;
  if (fullName.length < 2) return { error: "Enter the staff member's name" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address" };
  if (input.password && input.password.length < 6) {
    return { error: "Password must be at least 6 characters" };
  }

  // Branch must belong to this agency. A Manager (branch manager) must have one.
  const branchId = input.branchId?.trim() || null;
  if (branchId) {
    const branch = await prisma.agencyBranch.findFirst({
      where: { id: branchId, agencyId: agency.id },
      select: { id: true },
    });
    if (!branch) return { error: "Select a valid branch" };
  }

  const clash = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (clash) return { error: "A user with this email already exists" };

  let staffUserId: string;
  try {
    staffUserId = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          supabaseId: `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          email,
          fullName,
          phone,
          role,
          isActive: true,
        },
      });
      await tx.agencyUser.create({
        data: { userId: u.id, agencyId: agency.id, branchId, status: "ACTIVE" },
      });
      return u.id;
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { error: "That email or phone number is already in use" };
    }
    console.error("[createAgencyStaff]", err);
    return { error: "Could not create the staff member" };
  }

  // Provision a login so they can sign in (temp password when none supplied).
  const prov = await provisionLogin({
    userId: staffUserId,
    email,
    fullName,
    role,
    password: input.password || undefined,
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: "CREATE_AGENCY_STAFF",
      resource: "agency",
      resourceId: agency.id,
      newValue: { email, role, branchId, loginProvisioned: !prov.error },
    },
  });

  revalidatePath("/agency/staff");

  if (prov.error) {
    return { success: true, staffId: staffUserId, email, loginError: prov.error };
  }
  return {
    success: true,
    staffId: staffUserId,
    email,
    password: prov.password,
    emailSent: Boolean(prov.emailSent),
  };
}

interface UpdateAgencyStaffInput {
  userId: string;
  fullName: string;
  phone?: string | null;
  branchId?: string | null;
  isActive: boolean;
  /** New role. Only owner-assignable roles; the owner's role can't be changed. */
  role?: string;
}

/**
 * Edit an existing staff member's profile. Scoped: an owner may only edit
 * staff in their own agency. The login email is not editable here.
 */
export async function updateAgencyStaff(input: UpdateAgencyStaffInput) {
  const user = await requireRole(["AGENCY_OWNER", "SUPER_ADMIN"]);

  const target = await prisma.agencyUser.findFirst({
    where: {
      userId: input.userId,
      ...(user.role === "SUPER_ADMIN" ? {} : { agency: { owner: { supabaseId: user.supabaseId } } }),
    },
    select: {
      id: true, agencyId: true, branchId: true,
      user: { select: { role: true, fullName: true, phone: true, isActive: true } },
    },
  });
  if (!target) return { error: "Staff member not found in your agency" };

  const fullName = input.fullName.trim();
  if (fullName.length < 2) return { error: "Enter the staff member's name" };

  // Never deactivate an agency owner — it would lock them out of their agency.
  if (target.user.role === "AGENCY_OWNER" && !input.isActive) {
    return { error: "You can't deactivate the agency owner" };
  }

  // Resolve the (possibly new) role. The owner's role is fixed; any other staff
  // can be switched between owner-assignable roles only.
  let newRole = target.user.role;
  if (input.role && input.role !== target.user.role) {
    if (target.user.role === "AGENCY_OWNER") {
      return { error: "You can't change the agency owner's role" };
    }
    if (!OWNER_ASSIGNABLE_ROLES.includes(input.role as AgencyAssignableRole)) {
      return { error: "You can't assign that role" };
    }
    newRole = input.role as typeof target.user.role;
  }

  const branchId = input.branchId?.trim() || null;
  if (branchId) {
    const branch = await prisma.agencyBranch.findFirst({
      where: { id: branchId, agencyId: target.agencyId },
      select: { id: true },
    });
    if (!branch) return { error: "Select a valid branch" };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: input.userId },
        data: { fullName, phone: input.phone?.trim() || null, isActive: input.isActive, role: newRole },
      });
      await tx.agencyUser.update({
        where: { id: target.id },
        data: { branchId, status: input.isActive ? "ACTIVE" : "INACTIVE" },
      });
      // Keep a Manager recognised as the manager of their (new) branch.
      if (target.user.role === "BRANCH_MANAGER" && branchId) {
        await tx.agencyBranch.update({ where: { id: branchId }, data: { managerId: input.userId } });
      }
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { error: "That phone number is already in use" };
    }
    return { error: "Could not update the staff member" };
  }

  const { oldValue, newValue, changed } = diffFields(
    { fullName: target.user.fullName, phone: target.user.phone, isActive: target.user.isActive, branchId: target.branchId, role: target.user.role },
    { fullName, phone: input.phone?.trim() || null, isActive: input.isActive, branchId, role: newRole },
    ["fullName", "phone", "isActive", "branchId", "role"]
  );
  if (changed) {
    await recordChange({
      userId: user.id,
      action: "UPDATE_AGENCY_STAFF",
      resource: "agency_user",
      resourceId: target.id,
      oldValue,
      newValue,
    });
  }

  revalidatePath("/agency/staff");
  return { success: true };
}

type AgencyStaffStatus = "ACTIVE" | "SUSPENDED" | "TERMINATED";

/**
 * Who may change an agency staff member's status:
 * - SUPER_ADMIN: anyone
 * - AGENCY_OWNER / AGENCY_ADMIN: staff in their own agency
 * - BRANCH_MANAGER (agency): staff in their own agency branch
 * - SUGG_BRANCH_MANAGER: staff of agencies mapped under their Sugg branch
 */
async function canManageAgencyStaffStatus(
  actor: { id: string; supabaseId: string; role: string },
  target: { agencyId: string; branchId: string | null; agencySuggBranchId: string | null }
): Promise<boolean> {
  if (actor.role === "SUPER_ADMIN") return true;

  if (actor.role === "SUGG_BRANCH_MANAGER") {
    const scope = await getSuggBranchScope(actor as never);
    return !!scope && !!target.agencySuggBranchId && target.agencySuggBranchId === scope.suggBranchId;
  }

  if (actor.role === "AGENCY_OWNER") {
    const owned = await prisma.agency.findFirst({
      where: { id: target.agencyId, owner: { supabaseId: actor.supabaseId } },
      select: { id: true },
    });
    return !!owned;
  }

  if (actor.role === "AGENCY_ADMIN") {
    const membership = await prisma.agencyUser.findFirst({
      where: { agencyId: target.agencyId, user: { supabaseId: actor.supabaseId } },
      select: { id: true },
    });
    return !!membership;
  }

  if (actor.role === "BRANCH_MANAGER") {
    const membership = await prisma.agencyUser.findFirst({
      where: { agencyId: target.agencyId, user: { supabaseId: actor.supabaseId } },
      select: { branchId: true },
    });
    return !!membership && membership.branchId != null && membership.branchId === target.branchId;
  }

  return false;
}

/**
 * Change an agency staff member's status (ACTIVE / SUSPENDED / TERMINATED) with a
 * mandatory reason. Suspending or terminating disables their login; reactivating
 * re-enables it. The change + reason is audit-logged (resource "agency_user") so it
 * shows in the staff member's Change History. Identified by their user id.
 */
export async function updateAgencyStaffStatus(
  staffUserId: string,
  status: AgencyStaffStatus,
  reason: string
) {
  const actor = await getAuthUser();
  if (!actor) return { error: "Unauthorized" };

  if (!["ACTIVE", "SUSPENDED", "TERMINATED"].includes(status)) {
    return { error: "Invalid status" };
  }
  const trimmedReason = reason?.trim() ?? "";
  if (!trimmedReason) return { error: "A reason is required to change status" };

  const target = await prisma.agencyUser.findUnique({
    where: { userId: staffUserId },
    select: {
      id: true,
      agencyId: true,
      branchId: true,
      status: true,
      user: { select: { id: true, role: true } },
      agency: { select: { suggBranchId: true } },
    },
  });
  if (!target) return { error: "Staff member not found" };

  // Never suspend/terminate an agency owner — it would lock them out of their agency.
  if (target.user.role === "AGENCY_OWNER" && status !== "ACTIVE") {
    return { error: "You can't suspend or terminate the agency owner" };
  }

  const allowed = await canManageAgencyStaffStatus(actor, {
    agencyId: target.agencyId,
    branchId: target.branchId,
    agencySuggBranchId: target.agency.suggBranchId,
  });
  if (!allowed) return { error: "You cannot manage this staff member" };

  if (target.status === status) return { error: "Staff member already has this status" };

  const active = status === "ACTIVE";

  await prisma.$transaction(async (tx) => {
    await tx.agencyUser.update({ where: { id: target.id }, data: { status } });
    await tx.user.update({ where: { id: staffUserId }, data: { isActive: active } });
    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: "UPDATE_AGENCY_STAFF_STATUS",
        resource: "agency_user",
        resourceId: target.id,
        oldValue: { status: target.status },
        newValue: { status, reason: trimmedReason },
      },
    });
  });

  revalidatePath(`/agency/staff/${staffUserId}/edit`);
  revalidatePath("/agency/staff");
  if (target.branchId) revalidatePath(`/agency/branches/${target.branchId}`);
  return { success: true };
}
