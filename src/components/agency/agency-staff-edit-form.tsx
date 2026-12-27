"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { updateAgencyStaff } from "@/actions/agency-staff";
import { OWNER_ASSIGNABLE_ROLES, AGENCY_ROLE_LABELS, type AgencyAssignableRole } from "@/lib/agency-roles";

const prettyRole = (r: string) =>
  AGENCY_ROLE_LABELS[r as AgencyAssignableRole] ??
  r.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

export interface StaffEditData {
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  isActive: boolean;
  branchId: string | null;
  isOwner: boolean;
}

interface Props {
  staff: StaffEditData;
}

export function AgencyStaffEditForm({ staff }: Props) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(staff.fullName);
  const [phone, setPhone] = useState(staff.phone ?? "");
  const [role, setRole] = useState(staff.role);
  // Branch and status are managed elsewhere; preserve current values on save.

  // Assignable roles, plus the member's current role if it isn't one of them
  // (e.g. an existing Manager) so the dropdown shows where they stand.
  const roleOptions = Array.from(new Set<string>([staff.role, ...OWNER_ASSIGNABLE_ROLES]));

  const save = async () => {
    if (fullName.trim().length < 2) {
      toast({ title: "Enter the staff member's name", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await updateAgencyStaff({
        userId: staff.userId,
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        branchId: staff.branchId,
        isActive: staff.isActive,
        role,
      });
      if (res?.error) {
        toast({ title: "Error", description: res.error, variant: "destructive" });
        return;
      }
      toast({ title: "Staff updated" });
      router.push("/agency/staff");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border bg-card p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Edit Staff</h1>
        <p className="text-muted-foreground text-sm mt-1">{staff.role.replace(/_/g, " ")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Full Name *</Label>
          <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Email</Label>
          <Input value={staff.email} readOnly disabled />
          <p className="text-xs text-muted-foreground">The login email can&apos;t be changed here.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Phone</Label>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98xxxxxxxx" />
        </div>
        <div className="space-y-1.5">
          <Label>Role</Label>
          <Select value={role} onValueChange={setRole} disabled={staff.isOwner}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {roleOptions.map((r) => (
                <SelectItem key={r} value={r} disabled={!OWNER_ASSIGNABLE_ROLES.includes(r as AgencyAssignableRole)}>
                  {prettyRole(r)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {staff.isOwner && <p className="text-xs text-muted-foreground">The agency owner&apos;s role can&apos;t be changed.</p>}
        </div>
      </div>

      <div className="flex gap-3 pt-1">
        <Button variant="outline" onClick={() => router.back()} disabled={saving}>Cancel</Button>
        <Button onClick={save} disabled={saving} className="gap-2">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Save changes
        </Button>
      </div>
    </div>
  );
}
