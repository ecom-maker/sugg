"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { reassignAgencyLead } from "@/actions/agency-leads";

/**
 * Counselor reassignment for an agency lead. Status, follow-up and notes are
 * handled by the shared <LeadActions> "Status & Notes" panel.
 */
export function AgencyLeadActions({
  leadId,
  currentAssigneeId,
  counselors,
  canAssign,
}: {
  leadId: string;
  currentAssigneeId: string | null;
  counselors: { id: string; name: string }[];
  /** Owner / admin / branch manager — may (re)assign. Counselors cannot. */
  canAssign: boolean;
}) {
  const router = useRouter();
  const [assignee, setAssignee] = useState<string>(currentAssigneeId ?? "");
  const [busy, setBusy] = useState(false);

  // Counselors (and anyone who can't assign) see nothing.
  if (!canAssign) return null;

  // Owner/admin with no counselors to pick from: show the card with guidance
  // rather than hiding the assign option entirely.
  if (counselors.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-5 space-y-2">
        <h2 className="font-semibold">Assign counselor</h2>
        <p className="text-sm text-muted-foreground">
          No active counselors in your agency yet.{" "}
          <Link href="/agency/staff/new" className="text-primary underline underline-offset-2">
            Add a counsellor
          </Link>{" "}
          to assign this lead.
        </p>
      </div>
    );
  }

  const saveAssignee = async () => {
    if (!assignee || assignee === currentAssigneeId) return;
    setBusy(true);
    const res = await reassignAgencyLead(leadId, assignee);
    if (res.error) {
      toast({ title: "Error", description: String(res.error), variant: "destructive" });
    } else {
      toast({ title: "Lead reassigned" });
      router.refresh();
    }
    setBusy(false);
  };

  return (
    <div className="rounded-lg border bg-card p-5 space-y-4">
      <h2 className="font-semibold">Assign counselor</h2>
      <div className="space-y-2">
        <Label>Assigned counselor</Label>
        <div className="flex gap-2">
          <div className="flex-1">
            <Select value={assignee} onValueChange={setAssignee} disabled={busy}>
              <SelectTrigger>
                <SelectValue placeholder="Select counselor" />
              </SelectTrigger>
              <SelectContent>
                {counselors.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            variant="outline"
            onClick={saveAssignee}
            disabled={busy || !assignee || assignee === currentAssigneeId}
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Reassign"}
          </Button>
        </div>
      </div>
    </div>
  );
}
