"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import type { CounselorCommissionBasis } from "@prisma/client";
import { COUNSELOR_BASIS_LABEL } from "@/lib/counselor-commission";
import { setCounselorCommissionRule, removeCounselorCommissionRule } from "@/actions/counselor-commissions";

const BASES: CounselorCommissionBasis[] = ["FIXED", "PERCENT_OF_AGENCY_COMMISSION", "PERCENT_OF_TUITION"];

export interface RuleState {
  ruleId: string | null;
  basis: CounselorCommissionBasis | null;
  value: number | null;
}

export interface CounselorRow extends RuleState {
  counselorId: string;
  name: string;
  effectiveLabel: string;
  earned: number;
  pending: number;
}

const money = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function RuleEditor({
  counselorId,
  initial,
  canManage,
  onSaved,
}: {
  counselorId: string | null;
  initial: RuleState;
  canManage: boolean;
  onSaved: () => void;
}) {
  const [basis, setBasis] = useState<CounselorCommissionBasis>(initial.basis ?? "FIXED");
  const [value, setValue] = useState<string>(initial.value != null ? String(initial.value) : "");
  const [busy, setBusy] = useState<null | "save" | "clear">(null);

  if (!canManage) return null;

  const save = async () => {
    const num = parseFloat(value);
    if (!Number.isFinite(num) || num < 0) {
      toast({ title: "Enter a valid value", variant: "destructive" });
      return;
    }
    setBusy("save");
    const res = await setCounselorCommissionRule({ counselorId, basis, value: num });
    setBusy(null);
    if (res?.error) {
      toast({ title: "Error", description: String(res.error), variant: "destructive" });
      return;
    }
    toast({ title: "Saved" });
    onSaved();
  };

  const clear = async () => {
    if (!initial.ruleId) return;
    setBusy("clear");
    const res = await removeCounselorCommissionRule(initial.ruleId);
    setBusy(null);
    if (res?.error) {
      toast({ title: "Error", description: String(res.error), variant: "destructive" });
      return;
    }
    toast({ title: "Removed" });
    onSaved();
  };

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Select value={basis} onValueChange={(v) => setBasis(v as CounselorCommissionBasis)}>
          <SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {BASES.map((b) => (
              <SelectItem key={b} value={b}>{COUNSELOR_BASIS_LABEL[b]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Input
        type="number"
        min={0}
        step="0.01"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={basis === "FIXED" ? "Amount ₹" : "Percent %"}
        className="w-28"
      />
      <Button size="sm" onClick={save} disabled={busy !== null} className="gap-1">
        {busy === "save" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} Save
      </Button>
      {initial.ruleId && (
        <Button size="sm" variant="outline" onClick={clear} disabled={busy !== null}>
          {busy === "clear" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          {counselorId === null ? "Remove default" : "Use default"}
        </Button>
      )}
    </div>
  );
}

export function CounselorCommissionManager({
  canManage,
  defaultRule,
  rows,
}: {
  canManage: boolean;
  defaultRule: RuleState;
  rows: CounselorRow[];
}) {
  const router = useRouter();
  const refresh = () => router.refresh();

  return (
    <div className="space-y-6">
      {/* Agency-wide default */}
      <div className="rounded-lg border bg-card p-5 space-y-3">
        <div>
          <h2 className="font-semibold">Agency-wide default</h2>
          <p className="text-xs text-muted-foreground">
            Applied to every counselor who doesn&apos;t have their own rate below.
          </p>
        </div>
        {canManage ? (
          <RuleEditor counselorId={null} initial={defaultRule} canManage onSaved={refresh} />
        ) : (
          <p className="text-sm">
            {defaultRule.basis
              ? `${COUNSELOR_BASIS_LABEL[defaultRule.basis]} — ${defaultRule.value}`
              : "No default set."}
          </p>
        )}
      </div>

      {/* Per-counselor rates + earnings */}
      <div className="rounded-lg border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Counselor</th>
              <th className="text-left px-4 py-3 font-medium">{canManage ? "Commission rate" : "Effective rate"}</th>
              <th className="text-right px-4 py-3 font-medium">Earned (paid)</th>
              <th className="text-right px-4 py-3 font-medium">Pending</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? (
              <tr><td colSpan={4} className="text-center py-12 text-muted-foreground">No counselors yet.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.counselorId} className="hover:bg-muted/30 align-top">
                  <td className="px-4 py-3 font-medium">{r.name}</td>
                  <td className="px-4 py-3">
                    {canManage ? (
                      <RuleEditor
                        counselorId={r.counselorId}
                        initial={{ ruleId: r.ruleId, basis: r.basis, value: r.value }}
                        canManage
                        onSaved={refresh}
                      />
                    ) : (
                      <span>{r.effectiveLabel}</span>
                    )}
                    {canManage && <p className="text-xs text-muted-foreground mt-1">Effective: {r.effectiveLabel}</p>}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-green-600">{money(r.earned)}</td>
                  <td className="px-4 py-3 text-right text-yellow-600">{money(r.pending)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
