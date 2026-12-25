import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getSuggBranchScope } from "@/lib/sugg-branch-scope";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { AgencyForm } from "@/components/agencies/agency-form";

export const metadata: Metadata = { title: "New Agency" };

// Branch Managers create agencies mapped to their own Sugg Branch. The API
// (POST /api/admin/agencies) scopes the new agency to this branch and rejects
// locations outside its territory.
export default async function BranchNewAgencyPage() {
  const user = await requireRole(["SUGG_BRANCH_MANAGER", "SUPER_ADMIN"]);
  const scope = await getSuggBranchScope(user);

  return (
    <div className="p-6 space-y-4">
      <Button variant="ghost" size="sm" asChild className="gap-2 -ml-2">
        <Link href="/sugg-branch/agencies">
          <ArrowLeft className="w-4 h-4" /> Back to Agencies
        </Link>
      </Button>

      {scope ? (
        <>
          <div>
            <h1 className="text-2xl font-bold">New Agency</h1>
            <p className="text-muted-foreground text-sm mt-1">
              This agency will be mapped to <span className="font-medium">{scope.branchName}</span>.
              Its location must fall within your branch&apos;s territory.
            </p>
          </div>
          <AgencyForm afterCreateHref="/sugg-branch/agencies" />
        </>
      ) : (
        <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
          No Sugg Branch is assigned to your account, so you can&apos;t create agencies here.
          {user.role === "SUPER_ADMIN" && (
            <>
              {" "}
              Super Admins create agencies from{" "}
              <Link href="/admin/agencies/new" className="underline">
                Admin → Agencies
              </Link>
              .
            </>
          )}
        </div>
      )}
    </div>
  );
}
