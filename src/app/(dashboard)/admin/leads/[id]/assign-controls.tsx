"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { assignLeadBranches } from "@/actions/leads";

const NONE = "__none__";

type SuggOption = { id: string; label: string };
type AgencyOption = { id: string; label: string; suggBranchId: string | null };

export function AssignControls({
  leadId,
  suggBranchId,
  branchId,
  suggBranches,
  agencyBranches,
}: {
  leadId: string;
  suggBranchId: string | null;
  branchId: string | null;
  suggBranches: SuggOption[];
  agencyBranches: AgencyOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [sugg, setSugg] = useState(suggBranchId ?? NONE);
  const [agency, setAgency] = useState(branchId ?? NONE);

  // Only agency branches whose agency is mapped to the selected Sugg branch.
  const agencyOptions = useMemo(
    () => (sugg === NONE ? [] : agencyBranches.filter((b) => b.suggBranchId === sugg)),
    [sugg, agencyBranches]
  );

  function persist(
    update: { suggBranchId?: string | null; branchId?: string | null },
    onError: () => void
  ) {
    startTransition(async () => {
      const res = await assignLeadBranches(leadId, update);
      if (res?.error) {
        onError();
        toast({ title: "Assignment failed", description: res.error, variant: "destructive" });
        return;
      }
      toast({ title: "Lead assignment updated" });
      router.refresh();
    });
  }

  function onSuggChange(v: string) {
    const prevSugg = sugg;
    const prevAgency = agency;
    setSugg(v);

    // If the current agency branch isn't mapped to the new Sugg branch, clear it.
    const agencyStillValid =
      v !== NONE &&
      agency !== NONE &&
      agencyBranches.find((b) => b.id === agency)?.suggBranchId === v;

    const update: { suggBranchId: string | null; branchId?: string | null } = {
      suggBranchId: v === NONE ? null : v,
    };
    if (!agencyStillValid && agency !== NONE) {
      setAgency(NONE);
      update.branchId = null;
    }

    persist(update, () => {
      setSugg(prevSugg);
      setAgency(prevAgency);
    });
  }

  function onAgencyChange(v: string) {
    const prev = agency;
    setAgency(v);
    persist({ branchId: v === NONE ? null : v }, () => setAgency(prev));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium text-muted-foreground">Assign to</span>

      <Select value={sugg} disabled={isPending} onValueChange={onSuggChange}>
        <SelectTrigger className="h-8 w-[200px] text-sm">
          <SelectValue placeholder="Sugg branch" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Sugg branch — none</SelectItem>
          {suggBranches.map((b) => (
            <SelectItem key={b.id} value={b.id}>
              {b.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={agency}
        disabled={isPending || sugg === NONE}
        onValueChange={onAgencyChange}
      >
        <SelectTrigger className="h-8 w-[240px] text-sm">
          <SelectValue placeholder={sugg === NONE ? "Select a Sugg branch first" : "Agency branch"} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Agency branch — none</SelectItem>
          {agencyOptions.length === 0 ? (
            <div className="px-2 py-1.5 text-sm text-muted-foreground">
              No agencies mapped to this branch
            </div>
          ) : (
            agencyOptions.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.label}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
