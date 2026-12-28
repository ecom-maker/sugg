import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AlertTriangle, Bug } from "lucide-react";

export const metadata: Metadata = { title: "Error Log" };

const fmt = (d: Date) =>
  new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

type ErrRow = {
  id: string;
  createdAt: Date;
  message: string;
  stack: string | null;
  url: string | null;
  method: string | null;
  source: string | null;
  userEmail: string | null;
  userId: string | null;
};

export default async function AdminErrorsPage() {
  await requireRole(["SUPER_ADMIN"]);

  let rows: ErrRow[] = [];
  let tableReady = true;
  try {
    rows = await prisma.errorLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true, createdAt: true, message: true, stack: true,
        url: true, method: true, source: true, userEmail: true, userId: true,
      },
    });
  } catch {
    // Table not created on this database yet.
    tableReady = false;
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Bug className="h-6 w-6" aria-hidden="true" /> Error Log
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Server errors and who hit them (last 200). Super Admin only.
        </p>
      </div>

      {!tableReady ? (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-semibold">Error log isn&apos;t set up on this database yet.</p>
            <p>
              Run <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-xs dark:bg-white/10">prisma/migrations/add_error_logs.sql</code> on the live database, then reload.
              Errors will be recorded from that point on.
            </p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-4 py-3 text-left font-medium">When</th>
                <th className="px-4 py-3 text-left font-medium">Error</th>
                <th className="px-4 py-3 text-left font-medium">Where</th>
                <th className="px-4 py-3 text-left font-medium">Who hit it</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-muted-foreground">
                    No errors recorded. 🎉
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="align-top transition-colors hover:bg-muted/30">
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{fmt(r.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium break-words">{r.message}</div>
                      {r.stack && (
                        <details className="mt-1">
                          <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Stack</summary>
                          <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded bg-muted p-2 text-[11px] leading-snug">{r.stack}</pre>
                        </details>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <div className="font-mono text-xs break-all">{r.url ?? "—"}</div>
                      <div className="text-[11px] uppercase tracking-wide">{[r.method, r.source].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {r.userEmail ?? (r.userId ? `${r.userId.slice(0, 8)}…` : "Anonymous")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
