import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { LeadCaptureForm } from "@/components/leads/lead-capture-form";
import { LeadActions } from "@/components/leads/lead-actions";
import { updateLeadFromForm } from "@/actions/leads";
import type { LeadStatus } from "@/types";

export const metadata: Metadata = { title: "Edit lead" };

const splitList = (v: string | null) =>
  (v ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

export default async function EditLeadPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["SUPER_ADMIN"]);
  const { id } = await params;

  const lead = await prisma.lead.findUnique({
    where: { id },
    select: { id: true, code: true, status: true, expectedClosingDate: true, student: true },
  });
  if (!lead) notFound();

  const s = lead.student;
  const initial = {
    name: s.name ?? "",
    mobile: s.mobile ?? "",
    email: s.email ?? "",
    city: s.city ?? "",
    qualification: s.qualification ?? "",
    expectedClosingDate: lead.expectedClosingDate ? lead.expectedClosingDate.toISOString().slice(0, 10) : "",
    feeMin: s.budgetMin != null ? Number(s.budgetMin) : 0,
    feeMax: s.budget != null ? Number(s.budget) : undefined,
    courses: splitList(s.interestedCourse),
    preferredColleges: splitList(s.preferredCollege),
  };

  return (
    <div className="p-6 space-y-4 max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="-ml-2 gap-2">
        <Link href={`/admin/leads/${id}`}>
          <ArrowLeft className="w-4 h-4" /> Back to lead
        </Link>
      </Button>
      <LeadCaptureForm
        mode="edit"
        action={updateLeadFromForm.bind(null, lead.id)}
        redirectTo={`/admin/leads/${id}`}
        initial={initial}
        title="Edit Lead"
        subtitle={lead.code ? `Update lead ${lead.code}.` : "Update this student lead."}
      />

      <div className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Status &amp; notes</h2>
        <LeadActions
          leadId={lead.id}
          currentStatus={lead.status as LeadStatus}
          shortlistedCollege={s.shortlistedCollege}
          preferredColleges={splitList(s.preferredCollege)}
        />
      </div>
    </div>
  );
}
