import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getFeatureFlagStates } from "@/lib/feature-flags";
import { AlertTriangle, ToggleRight } from "lucide-react";
import { FlagToggle } from "./flag-toggle";

export const metadata: Metadata = { title: "Feature Flags" };
export const dynamic = "force-dynamic";

const fmt = (d: Date) =>
  new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

export default async function AdminFlagsPage() {
  await requireRole(["SUPER_ADMIN"]);
  const { states, tableReady } = await getFeatureFlagStates();

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <ToggleRight className="h-6 w-6" aria-hidden="true" /> Feature Flags
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Turn platform features on or off. Changes take effect immediately and are
          read by the app via <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">isFeatureEnabled()</code>.
          Super Admin only. Every change is recorded in the audit log.
        </p>
      </div>

      {!tableReady && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-semibold">Feature flags aren&apos;t set up on this database yet.</p>
            <p>
              Run <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-xs dark:bg-white/10">prisma/migrations/add_feature_flags.sql</code> on the live database to make toggles persist.
              Until then each flag uses its code-defined default, and saving a change will fail.
            </p>
          </div>
        </div>
      )}

      <div className="divide-y rounded-lg border bg-card">
        {states.map((f) => (
          <div key={f.key} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">{f.label}</span>
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{f.key}</code>
              </div>
              <p className="text-sm text-muted-foreground">{f.description}</p>
              <p className="text-xs text-muted-foreground/70">
                {f.updatedAt ? `Last changed ${fmt(f.updatedAt)}` : "Using default — never changed"}
              </p>
            </div>
            <div className="shrink-0">
              <FlagToggle flagKey={f.key} enabled={f.enabled} disabled={!tableReady} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
