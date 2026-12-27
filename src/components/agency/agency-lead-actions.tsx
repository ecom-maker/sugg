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
}: {
  leadId: string;
  currentAssigneeId: string | null;
  counselors: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [assignee, setAssignee] = useState<string>(currentAssigneeId ?? "");
  const [busy, setBusy] = useState(false);

  if (counselors.length === 0) return null;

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
