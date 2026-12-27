import { Check, XCircle } from "lucide-react";
import { leadStatusLabel, type LeadStatus } from "@/types";

const STAGES: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "COUNSELING_SCHEDULED",
  "COLLEGE_SHORTLISTED",
  "APPLICATION_SUBMITTED",
  "OFFER_RECEIVED",
  "ADMISSION_CONFIRMED",
];

/**
 * Where this lead sits in the admission journey. Full stepper on md+,
 * compact "Step x of y" progress bar on small screens. Lost leads get a
 * clear closed state instead of a misleading progress position.
 */
export function LeadPipeline({ status }: { status: LeadStatus }) {
  if (status === "LOST") {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
        <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          <span className="font-semibold">Lead closed as Lost.</span> Change the status to reopen it.
        </span>
      </div>
    );
  }

  const current = Math.max(0, STAGES.indexOf(status));
  const pct = Math.round(((current + 1) / STAGES.length) * 100);

  return (
    <nav aria-label="Admission progress" className="rounded-2xl border bg-card px-5 py-4 shadow-sm">
      {/* Small screens */}
      <div className="md:hidden">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">{leadStatusLabel(status)}</span>
          <span className="text-muted-foreground">
            Step {current + 1} of {STAGES.length}
          </span>
        </div>
        <div
          className="mt-2 h-2 rounded-full bg-muted overflow-hidden"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={STAGES.length}
          aria-valuenow={current + 1}
          aria-label="Admission progress"
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* md+ */}
      <ol className="hidden md:flex items-start">
        {STAGES.map((s, i) => {
          const done = i < current;
          const isCurrent = i === current;
          return (
            <li key={s} className="flex-1 flex flex-col items-center text-center relative min-w-0">
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-3.5 right-1/2 w-full h-0.5 -z-0 ${i <= current ? "bg-primary" : "bg-muted"}`}
                />
              )}
              <span
                className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ring-4 ring-card ${
                  done
                    ? "bg-primary text-primary-foreground"
                    : isCurrent
                      ? "bg-primary text-primary-foreground shadow-[0_0_0_4px_hsl(var(--primary)/0.2)]"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : i + 1}
              </span>
              <span
                className={`mt-2 px-1 text-[11px] leading-tight ${isCurrent ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                aria-current={isCurrent ? "step" : undefined}
              >
                {leadStatusLabel(s)}
                <span className="sr-only">{done ? " (done)" : isCurrent ? " (current)" : ""}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
