"use client";

import { useState, useTransition } from "react";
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

type Option = { id: string; label: string };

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
  suggBranches: Option[];
  agencyBranches: Option[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [sugg, setSugg] = useState(suggBranchId ?? NONE);
  const [agency, setAgency] = useState(branchId ?? NONE);

  function save(
    field: "suggBranchId" | "branchId",
    value: string,
    revert: (v: string) => void,
    prev: string
  ) {
    startTransition(async () => {
      const res = await assignLeadBranches(leadId, {
        [field]: value === NONE ? null : value,
      });
      if (res?.error) {
        revert(prev);
        toast({ title: "Assignment failed", description: res.error, variant: "destructive" });
        return;
      }
      toast({ title: "Lead assignment updated" });
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium text-muted-foreground">Assign to</span>

      <Select
        value={sugg}
        disabled={isPending}
        onValueChange={(v) => {
          const prev = sugg;
          setSugg(v);
          save("suggBranchId", v, setSugg, prev);
        }}
      >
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
        disabled={isPending}
        onValueChange={(v) => {
          const prev = agency;
          setAgency(v);
          save("branchId", v, setAgency, prev);
        }}
      >
        <SelectTrigger className="h-8 w-[240px] text-sm">
          <SelectValue placeholder="Agency branch" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Agency branch — none</SelectItem>
          {agencyBranches.map((b) => (
            <SelectItem key={b.id} value={b.id}>
              {b.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
