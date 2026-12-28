"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { setFeatureFlag } from "@/actions/admin-flags";

export function FlagToggle({
  flagKey,
  enabled,
  disabled,
}: {
  flagKey: string;
  enabled: boolean;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const toggle = () =>
    startTransition(async () => {
      const next = !enabled;
      const res = await setFeatureFlag(flagKey, next);
      if ("error" in res) {
        toast({ title: "Couldn't save", description: res.error, variant: "destructive" });
        return;
      }
      toast({ title: next ? "Feature enabled" : "Feature disabled" });
      router.refresh();
    });

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={enabled ? "Disable feature" : "Enable feature"}
      onClick={toggle}
      disabled={disabled || pending}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        enabled ? "bg-primary" : "bg-input"
      )}
    >
      <span
        className={cn(
          "inline-block h-5 w-5 transform rounded-full bg-background shadow transition-transform",
          enabled ? "translate-x-5" : "translate-x-0.5"
        )}
      />
    </button>
  );
}
