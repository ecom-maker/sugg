import { Eye } from "lucide-react";

/**
 * Sticky banner shown whenever a Super Admin is viewing the app as another
 * user. Exit is a plain GET link so it works even though all mutations are
 * blocked during impersonation.
 */
export function ImpersonationBanner({ viewingAs }: { viewingAs: string }) {
  return (
    <div className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-500 px-4 py-2 text-center text-sm font-medium text-amber-950">
      <span className="inline-flex items-center gap-1.5">
        <Eye className="h-4 w-4" aria-hidden="true" />
        Viewing as <strong>{viewingAs}</strong> — read-only.
      </span>
      <a
        href="/api/impersonate/stop"
        className="rounded-full bg-amber-950 px-3 py-0.5 text-xs font-semibold text-amber-50 hover:bg-amber-900"
      >
        Exit
      </a>
    </div>
  );
}
