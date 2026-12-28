"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Ban, ShieldCheck, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { sendPasswordReset, setUserBlocked } from "@/actions/admin-users";
import { startImpersonation } from "@/actions/impersonation";

export function UserActions({
  userId,
  blocked,
  isSelf,
}: {
  userId: string;
  blocked: boolean;
  /** The admin viewing their own account — can't block self. */
  isSelf: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const reset = () =>
    startTransition(async () => {
      const res = await sendPasswordReset(userId);
      if ("error" in res) {
        toast({ title: "Couldn't send", description: res.error, variant: "destructive" });
        return;
      }
      toast({ title: "Password reset email sent" });
      router.refresh();
    });

  const toggleBlock = () =>
    startTransition(async () => {
      const res = await setUserBlocked(userId, !blocked);
      if ("error" in res) {
        toast({ title: "Action failed", description: res.error, variant: "destructive" });
        return;
      }
      toast({ title: blocked ? "User unblocked" : "User blocked" });
      setConfirming(false);
      router.refresh();
    });

  const viewAs = () =>
    startTransition(async () => {
      const res = await startImpersonation(userId);
      // On success the action redirects; a return value means it failed.
      if (res && "error" in res) {
        toast({ title: "Couldn't start", description: res.error, variant: "destructive" });
      }
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!isSelf && (
        <Button variant="outline" size="sm" className="gap-1.5" onClick={viewAs} disabled={pending}>
          <Eye className="h-4 w-4" aria-hidden="true" /> View as (read-only)
        </Button>
      )}
      <Button variant="outline" size="sm" className="gap-1.5" onClick={reset} disabled={pending}>
        <KeyRound className="h-4 w-4" aria-hidden="true" /> Send password reset
      </Button>

      {blocked ? (
        <Button variant="outline" size="sm" className="gap-1.5" onClick={toggleBlock} disabled={pending}>
          <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Unblock
        </Button>
      ) : isSelf ? (
        <Button variant="outline" size="sm" className="gap-1.5" disabled title="You can't block your own account">
          <Ban className="h-4 w-4" aria-hidden="true" /> Block
        </Button>
      ) : confirming ? (
        <span className="inline-flex items-center gap-2">
          <Button variant="destructive" size="sm" onClick={toggleBlock} disabled={pending}>
            Confirm block
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={pending}>
            Cancel
          </Button>
        </span>
      ) : (
        <Button variant="outline" size="sm" className="gap-1.5 text-red-600 hover:text-red-700" onClick={() => setConfirming(true)} disabled={pending}>
          <Ban className="h-4 w-4" aria-hidden="true" /> Block
        </Button>
      )}
    </div>
  );
}
