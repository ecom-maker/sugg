"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { updateAgencyStaffStatus } from "@/actions/agency-staff";

type Status = "ACTIVE" | "SUSPENDED" | "TERMINATED";

const STATUS_LABELS: Record<Status, string> = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  TERMINATED: "Terminated",
};

const STATUS_VARIANT: Record<Status, "success" | "warning" | "destructive"> = {
  ACTIVE: "success",
  SUSPENDED: "warning",
  TERMINATED: "destructive",
};

// Any legacy AgencyUserStatus (PENDING/INACTIVE/ARCHIVED) is shown as-is but the
// control only offers the three lifecycle values.
export function AgencyStaffStatusBadge({ status }: { status: string }) {
  const known = status in STATUS_LABELS;
  return (
    <Badge variant={known ? STATUS_VARIANT[status as Status] : "secondary"}>
      {known ? STATUS_LABELS[status as Status] : status.charAt(0) + status.slice(1).toLowerCase()}
    </Badge>
  );
}

export function AgencyStaffStatusControl({
  staffUserId,
  currentStatus,
  variant = "card",
  disabledReason,
}: {
  staffUserId: string;
  currentStatus: string;
  variant?: "card" | "inline";
  /** When set, the control is read-only (e.g. the agency owner can't be suspended). */
  disabledReason?: string;
}) {
  const router = useRouter();
  const normalized: Status = (currentStatus in STATUS_LABELS ? currentStatus : "ACTIVE") as Status;
  const [status, setStatus] = useState<Status>(normalized);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const changed = status !== normalized;
  const canSave = changed && reason.trim().length > 0 && !busy && !disabledReason;

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    try {
      const res = await updateAgencyStaffStatus(staffUserId, status, reason.trim());
      if (res?.error) {
        toast({ title: "Couldn't update status", description: res.error, variant: "destructive" });
        return;
      }
      toast({
        title: `Status set to ${STATUS_LABELS[status]}`,
        description: status === "ACTIVE" ? "Login re-enabled." : "Login disabled while not active.",
      });
      setReason("");
      router.refresh();
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const StatusSelect = (
    <Select value={status} onValueChange={(v) => setStatus(v as Status)} disabled={busy || !!disabledReason}>
      <SelectTrigger className={variant === "inline" ? "h-9 w-[150px]" : undefined}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ACTIVE">Active</SelectItem>
        <SelectItem value="SUSPENDED">Suspended</SelectItem>
        <SelectItem value="TERMINATED">Terminated</SelectItem>
      </SelectContent>
    </Select>
  );

  const ReasonInput = (
    <input
      value={reason}
      onChange={(e) => setReason(e.target.value)}
      disabled={busy || !changed || !!disabledReason}
      placeholder={changed ? "Reason (required)" : "Pick a different status"}
      className="flex-1 min-w-[160px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
    />
  );

  const SaveButton = (
    <Button type="button" size="sm" onClick={save} disabled={!canSave} className="gap-2 shrink-0">
      {busy && <Loader2 className="w-4 h-4 animate-spin" />}
      Save
    </Button>
  );

  if (variant === "inline") {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <AgencyStaffStatusBadge status={currentStatus} />
        {disabledReason ? (
          <span className="text-xs text-muted-foreground">{disabledReason}</span>
        ) : (
          <>
            {StatusSelect}
            {ReasonInput}
            {SaveButton}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-muted-foreground" /> Status
        </h2>
        <AgencyStaffStatusBadge status={currentStatus} />
      </div>
      <p className="text-xs text-muted-foreground">
        Suspending or terminating disables this staff member&apos;s login. A reason is required and
        is saved to the change history.
      </p>
      {disabledReason ? (
        <p className="text-sm text-muted-foreground">{disabledReason}</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-[200px_1fr] sm:items-start">
            <div className="space-y-1.5">
              <Label>New status</Label>
              {StatusSelect}
            </div>
            <div className="space-y-1.5">
              <Label>Reason {changed && <span className="text-destructive">*</span>}</Label>
              {ReasonInput}
            </div>
          </div>
          <div className="flex justify-end">{SaveButton}</div>
        </>
      )}
    </div>
  );
}
