"use client";

import { useState } from "react";
import { BookOpen, Building2, Pencil, Wallet, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LeadDetailsEditor } from "@/components/leads/lead-details-editor";

function splitCsv(v: string | null): string[] {
  return (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

function money(n: number | null) {
  return n != null && n > 0
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n)
    : null;
}

function Chips({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <span className="text-sm text-muted-foreground">{empty}</span>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((c) => (
        <li key={c} className="rounded-full border bg-muted/40 px-3 py-1 text-sm">
          {c}
        </li>
      ))}
    </ul>
  );
}

interface Props {
  leadId: string;
  canEdit: boolean;
  budget: number | null;
  budgetMin: number | null;
  interestedCourse: string | null;
  preferredCollege: string | null;
  shortlistedCollege: string | null;
}

/**
 * "What they're looking for" — read view of the student's course, college and
 * fee preferences, with an inline Edit mode that opens <LeadDetailsEditor>.
 */
export function LeadPreferencesCard({
  leadId,
  canEdit,
  budget,
  budgetMin,
  interestedCourse,
  preferredCollege,
  shortlistedCollege,
}: Props) {
  const [editing, setEditing] = useState(false);
  const courses = splitCsv(interestedCourse);
  const colleges = splitCsv(preferredCollege);
  const hasFee = budgetMin != null || budget != null;

  return (
    <section aria-labelledby="prefs-heading" className="rounded-2xl border bg-card p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          <h2 id="prefs-heading" className="text-lg font-semibold">What they&apos;re looking for</h2>
          <p className="text-sm text-muted-foreground">Courses, colleges and budget</p>
        </div>
        {canEdit && !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)} className="gap-1.5 rounded-full">
            <Pencil className="w-3.5 h-3.5" /> Edit
          </Button>
        )}
      </div>

      {editing ? (
        <LeadDetailsEditor
          bare
          leadId={leadId}
          budget={budget}
          budgetMin={budgetMin}
          interestedCourse={interestedCourse}
          preferredCollege={preferredCollege}
          onSaved={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <dl className="divide-y">
          <div className="grid sm:grid-cols-[180px_1fr] gap-2 py-4 first:pt-0">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <BookOpen className="w-4 h-4" aria-hidden="true" /> Interested courses
            </dt>
            <dd><Chips items={courses} empty="No courses added" /></dd>
          </div>
          <div className="grid sm:grid-cols-[180px_1fr] gap-2 py-4">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <Building2 className="w-4 h-4" aria-hidden="true" /> Preferred colleges
            </dt>
            <dd><Chips items={colleges} empty="No colleges added" /></dd>
          </div>
          <div className="grid sm:grid-cols-[180px_1fr] gap-2 py-4">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <Wallet className="w-4 h-4" aria-hidden="true" /> Fee range
            </dt>
            <dd className="text-sm font-medium">
              {hasFee ? `${money(budgetMin) ?? "₹0"} – ${money(budget) ?? "Max"}` : <span className="font-normal text-muted-foreground">Not set</span>}
            </dd>
          </div>
          <div className="grid sm:grid-cols-[180px_1fr] gap-2 py-4 last:pb-0">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <Star className="w-4 h-4" aria-hidden="true" /> Shortlisted college
            </dt>
            <dd className="text-sm font-medium">
              {shortlistedCollege?.trim() || <span className="font-normal text-muted-foreground">Not shortlisted yet</span>}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
