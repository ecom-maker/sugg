"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { updateLeadStudentDetails, updateAgencyLeadStudentDetails } from "@/actions/leads";

export type LeadEditValues = {
  name: string;
  mobile: string;
  email: string;
  city: string;
  country: string;
  educationLevel: string;
  qualification: string;
  interestedCourse: string;
  preferredCollege: string;
  preferredCountry: string;
  shortlistedCollege: string;
  budget: string;
  budgetMin: string;
};

const FIELDS: { key: keyof LeadEditValues; label: string; type?: string; required?: boolean }[] = [
  { key: "name", label: "Name", required: true },
  { key: "mobile", label: "Mobile", required: true },
  { key: "email", label: "Email", type: "email" },
  { key: "city", label: "City" },
  { key: "country", label: "Country" },
  { key: "educationLevel", label: "Education level" },
  { key: "qualification", label: "Qualification" },
  { key: "interestedCourse", label: "Interested course" },
  { key: "preferredCollege", label: "Preferred college" },
  { key: "preferredCountry", label: "Preferred country" },
  { key: "shortlistedCollege", label: "Shortlisted college" },
  { key: "budget", label: "Max fees (budget)", type: "number" },
  { key: "budgetMin", label: "Min fees", type: "number" },
];

export function LeadEditForm({
  leadId,
  initial,
  surface = "admin",
}: {
  leadId: string;
  initial: LeadEditValues;
  /** Which area this form lives in — picks the action + redirect target. */
  surface?: "admin" | "agency";
}) {
  const router = useRouter();
  const [values, setValues] = useState<LeadEditValues>(initial);
  const [busy, setBusy] = useState(false);
  const basePath = surface === "agency" ? "/agency/leads" : "/admin/leads";
  const save = surface === "agency" ? updateAgencyLeadStudentDetails : updateLeadStudentDetails;

  const set = (key: keyof LeadEditValues, v: string) => setValues((p) => ({ ...p, [key]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    if (values.mobile.trim().replace(/\D/g, "").length < 10) {
      toast({ title: "Enter a valid mobile number", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const res = await save(leadId, values);
      if (res?.error) {
        toast({ title: "Couldn't save", description: res.error, variant: "destructive" });
        return;
      }
      toast({ title: "Lead updated" });
      router.push(`${basePath}/${leadId}`);
      router.refresh();
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="rounded-lg border bg-card p-5 grid gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <div key={f.key} className="space-y-1.5">
            <Label htmlFor={f.key}>
              {f.label} {f.required && <span className="text-destructive">*</span>}
            </Label>
            <Input
              id={f.key}
              type={f.type ?? "text"}
              value={values[f.key]}
              onChange={(e) => set(f.key, e.target.value)}
              disabled={busy}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push(`${basePath}/${leadId}`)} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy} className="gap-2">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Save changes
        </Button>
      </div>
    </form>
  );
}
