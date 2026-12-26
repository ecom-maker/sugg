import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAgencyLeadWhere } from "@/lib/agency-access";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { LeadEditForm, type LeadEditValues } from "@/components/leads/lead-edit-form";

export const metadata: Metadata = { title: "Edit lead" };

export default async function EditAgencyLeadPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["AGENCY_OWNER", "AGENCY_ADMIN", "BRANCH_MANAGER"]);
  const { id } = await params;

  // Scope guard: only leads the user may edit within their agency/branch.
  const scopeWhere = await getAgencyLeadWhere(user);
  const lead = await prisma.lead.findFirst({
    where: { id, ...scopeWhere } as never,
    select: { id: true, code: true, student: true },
  });
  if (!lead) notFound();

  const s = lead.student;
  const initial: LeadEditValues = {
    name: s.name ?? "",
    mobile: s.mobile ?? "",
    email: s.email ?? "",
    city: s.city ?? "",
    country: s.country ?? "",
    educationLevel: s.educationLevel ?? "",
    qualification: s.qualification ?? "",
    interestedCourse: s.interestedCourse ?? "",
    preferredCollege: s.preferredCollege ?? "",
    preferredCountry: s.preferredCountry ?? "",
    shortlistedCollege: s.shortlistedCollege ?? "",
    budget: s.budget != null ? String(s.budget) : "",
    budgetMin: s.budgetMin != null ? String(s.budgetMin) : "",
  };

  return (
    <div className="p-6 space-y-5 max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={`/agency/leads/${id}`}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to lead
        </Link>
      </Button>

      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-2xl font-bold">Edit lead</h1>
        {lead.code && <span className="font-mono text-sm text-muted-foreground">{lead.code}</span>}
      </div>

      <LeadEditForm leadId={lead.id} initial={initial} surface="agency" />
    </div>
  );
}
