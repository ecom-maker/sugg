"use server";

import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { provisionLogin } from "@/lib/agency-auth";
import { EMPLOYEE_ROLE_MAP, CAPABILITY_KEYS } from "@/lib/capabilities";
import { getEmployeeScope, scopeCanManage } from "@/lib/employee-scope";
import { revalidatePath } from "next/cache";

/**
 * Provision (or reset) a login for an employee. Creates/links the app user +
 * Supabase auth account. Optionally sets a specific login email and password;
 * when no password is given, a temp one is generated and returned once.
 * Allowed for whoever can manage the employee (Super Admin, or the Branch
 * Manager of the employee's branch).
 */
export async function provisionEmployeeLogin(
  employeeId: string,
  opts?: { email?: string; password?: string }
) {
  const actor = await getAuthUser();
  if (!actor) return { error: "Unauthorized" };
  const scope = await getEmployeeScope(actor);
  if (!scope) return { error: "Unauthorized" };

  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee) return { error: "Employee not found" };
  if (!scopeCanManage(scope, employee.branchId, employee.employeeType)) {
    return { error: "You cannot manage this employee" };
  }

  const email = (opts?.email?.trim() || employee.officialEmail || employee.personalEmail || "").trim();
  if (!email) {
    return { error: "Enter a login email (or add an official/personal email to this employee)" };
  }
  if (opts?.password !== undefined && opts.password.length > 0 && opts.password.length < 6) {
    return { error: "Password must be at least 6 characters" };
  }

  const fullName = `${employee.firstName} ${employee.lastName}`.trim();
  const role = EMPLOYEE_ROLE_MAP[employee.employeeType];

  // Reuse an existing user with this email; otherwise create one.
  let userId = employee.userId;
  if (!userId) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      userId = existing.id;
    } else {
      const created = await prisma.user.create({
        data: {
          supabaseId: `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          email,
          phone: employee.officialPhone || employee.personalPhone || null,
          fullName,
          role,
          isActive: true,
        },
      });
      userId = created.id;
    }
    await prisma.employee.update({ where: { id: employeeId }, data: { userId } });
  }

  // Keep the login's role aligned with the employee type on every (re)provision,
  // so a previously mis-mapped account is repaired. Never demote a Super Admin.
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (current && current.role !== "SUPER_ADMIN" && current.role !== role) {
    await prisma.user.update({ where: { id: userId }, data: { role } });
  }

  const result = await provisionLogin({
    userId,
    email,
    fullName,
    role,
    password: opts?.password || undefined,
  });
  if (result.error) return { error: result.error };

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: "PROVISION_EMPLOYEE_LOGIN",
      resource: "employee",
      resourceId: employeeId,
      newValue: { email, role, passwordSet: Boolean(opts?.password) },
    },
  });

  revalidatePath(`/admin/hr/employees/${employeeId}`);
  return { success: true, email: result.email, role, password: result.password, emailSent: result.emailSent };
}

/** Set an employee's capability grants (on their linked login). Super Admin only. */
export async function setEmployeeCapabilities(employeeId: string, capabilities: string[]) {
  const actor = await getAuthUser();
  if (!actor || actor.role !== "SUPER_ADMIN") return { error: "Unauthorized" };

  const invalid = capabilities.filter((c) => !CAPABILITY_KEYS.includes(c as never));
  if (invalid.length) return { error: `Unknown capability: ${invalid.join(", ")}` };

  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { user: { select: { id: true, capabilities: true } } },
  });
  if (!employee) return { error: "Employee not found" };
  if (!employee.user) {
    return { error: "Provision a login for this employee before granting access" };
  }

  const unique = Array.from(new Set(capabilities));
  await prisma.user.update({
    where: { id: employee.user.id },
    data: { capabilities: unique },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: "UPDATE_EMPLOYEE_CAPABILITIES",
      resource: "employee",
      resourceId: employeeId,
      oldValue: { capabilities: employee.user.capabilities },
      newValue: { capabilities: unique },
    },
  });

  revalidatePath(`/admin/hr/employees/${employeeId}`);
  return { success: true };
}

/**
 * Change an employee's employment status (ACTIVE / SUSPENDED / TERMINATED) with
 * a mandatory reason. Allowed for whoever can manage the employee (Super Admin,
 * or the Sugg Branch Manager of the employee's branch). Suspending or
 * terminating also deactivates the employee and disables their linked login;
 * reactivating re-enables it. The change (with reason) is written to the audit
 * log and surfaces in the employee's Change History.
 */
export async function updateEmployeeStatus(
  employeeId: string,
  status: "ACTIVE" | "SUSPENDED" | "TERMINATED",
  reason: string
) {
  const actor = await getAuthUser();
  if (!actor) return { error: "Unauthorized" };
  const scope = await getEmployeeScope(actor);
  if (!scope) return { error: "Unauthorized" };

  if (!["ACTIVE", "SUSPENDED", "TERMINATED"].includes(status)) {
    return { error: "Invalid status" };
  }
  const trimmedReason = reason?.trim() ?? "";
  if (!trimmedReason) return { error: "A reason is required to change status" };

  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, status: true, branchId: true, employeeType: true, userId: true },
  });
  if (!employee) return { error: "Employee not found" };
  if (!scopeCanManage(scope, employee.branchId, employee.employeeType)) {
    return { error: "You cannot manage this employee" };
  }
  if (employee.status === status) {
    return { error: "Employee already has this status" };
  }

  const active = status === "ACTIVE";

  await prisma.$transaction(async (tx) => {
    await tx.employee.update({
      where: { id: employeeId },
      data: { status, isActive: active },
    });
    // Enable/disable the linked login in step with the status.
    if (employee.userId) {
      await tx.user.update({ where: { id: employee.userId }, data: { isActive: active } });
    }
    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: "UPDATE_EMPLOYEE_STATUS",
        resource: "employee",
        resourceId: employeeId,
        oldValue: { status: employee.status },
        newValue: { status, reason: trimmedReason },
      },
    });
  });

  revalidatePath(`/admin/hr/employees/${employeeId}`);
  revalidatePath("/admin/hr/employees");
  return { success: true };
}
