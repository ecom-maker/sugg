"use client";

import { useEffect } from "react";

// Temporary diagnostic error boundary for the counselor lead detail page.
// Surfaces the error message / digest so we can see what is actually throwing
// in production instead of the generic "This page couldn't load" screen.
export default function LeadError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Also log to the browser console for the full stack.
    console.error("Lead detail page error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-3xl p-6 space-y-4">
      <h1 className="text-lg font-semibold text-destructive">Lead page error (diagnostic)</h1>
      <p className="text-sm text-muted-foreground">
        This temporary screen shows what went wrong so it can be fixed. Please screenshot it.
      </p>
      <div className="rounded-lg border bg-muted/40 p-4 text-sm space-y-2">
        <p><span className="font-medium">Message:</span> {error?.message || "(no message — server error, see digest)"}</p>
        {error?.digest && <p><span className="font-medium">Digest:</span> {error.digest}</p>}
        {error?.stack && (
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded bg-background p-3 text-xs">
            {error.stack}
          </pre>
        )}
      </div>
      <button
        type="button"
        onClick={reset}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
      >
        Try again
      </button>
    </div>
  );
}
