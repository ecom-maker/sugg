import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { CreateBranchForm } from "@/components/agency/create-branch-form";

export const metadata: Metadata = { title: "Create Branch" };

export default async function CreateBranchPage({
  searchParams,
}: {
  searchParams: Promise<{ agencyId?: string }>;
}) {
  await requireRole(["SUPER_ADMIN"]);
  const { agencyId } = await searchParams;
  if (!agencyId) notFound();

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true },
  });
  if (!agency) notFound();

  return (
    <div className="p-6 max-w-2xl">
      <Button asChild variant="ghost" size="sm" className="-ml-2 gap-2 mb-2">
        <Link href={`/admin/agencies/${agency.id}`}>
          <ArrowLeft className="w-4 h-4" /> Back to agency
        </Link>
      </Button>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Create New Branch</h1>
        <p className="text-muted-foreground text-sm mt-1">Set up a new branch for {agency.name}</p>
      </div>
      <CreateBranchForm agencyId={agency.id} redirectTo={`/admin/agencies/${agency.id}`} />
    </div>
  );
}
