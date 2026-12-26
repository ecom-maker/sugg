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
import { updateEmployeeStatus } from "@/actions/employees";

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

export function EmployeeStatusBadge({ status }: { status: Status }) {
  return <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABELS[status]}</Badge>;
}

export function EmployeeStatusControl({
  employeeId,
  currentStatus,
}: {
  employeeId: string;
  currentStatus: Status;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>(currentStatus);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const changed = status !== currentStatus;
  const canSave = changed && reason.trim().length > 0 && !busy;

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    try {
      const res = await updateEmployeeStatus(employeeId, status, reason.trim());
      if (res?.error) {
        toast({ title: "Couldn't update status", description: res.error, variant: "destructive" });
        return;
      }
      toast({
        title: `Status set to ${STATUS_LABELS[status]}`,
        description:
          status === "ACTIVE" ? "Login re-enabled." : "Login disabled while not active.",
      });
      setReason("");
      router.refresh();
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border bg-card p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-muted-foreground" /> Employment status
        </h2>
        <EmployeeStatusBadge status={currentStatus} />
      </div>
      <p className="text-xs text-muted-foreground">
        Suspending or terminating disables this employee&apos;s login. A reason is required and is
        saved to the change history.
      </p>

      <div className="grid gap-3 sm:grid-cols-[200px_1fr] sm:items-start">
        <div className="space-y-1.5">
          <Label>New status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as Status)} disabled={busy}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="SUSPENDED">Suspended</SelectItem>
              <SelectItem value="TERMINATED">Terminated</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>
            Reason {changed && <span className="text-destructive">*</span>}
          </Label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={busy || !changed}
            rows={2}
            placeholder={changed ? "Why is the status changing? (required)" : "Pick a different status to change it"}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={save} disabled={!canSave} className="gap-2">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Save status
        </Button>
      </div>
    </div>
  );
}
