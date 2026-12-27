"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { scheduleFollowup } from "@/actions/leads";

// Default the datetime-local input to tomorrow 10:00, in the browser's local time.
function defaultDueAt(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ScheduleFollowupDialog({
  leadId,
  triggerClassName,
}: {
  leadId: string;
  triggerClassName?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dueAt, setDueAt] = useState(defaultDueAt);
  const [title, setTitle] = useState("Follow-up");
  const [note, setNote] = useState("");
  const firstFieldRef = useRef<HTMLInputElement>(null);

  // Focus the date field and support Escape-to-close when the dialog opens.
  useEffect(() => {
    if (!open) return;
    firstFieldRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function save() {
    if (!dueAt) {
      toast({ title: "Pick a date and time", variant: "destructive" });
      return;
    }
    const when = new Date(dueAt);
    if (Number.isNaN(when.getTime())) {
      toast({ title: "Invalid date/time", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await scheduleFollowup({
        leadId,
        title: title.trim() || "Follow-up",
        description: note.trim() || undefined,
        dueAt: when,
      });
      toast({ title: "Follow-up scheduled" });
      setOpen(false);
      setNote("");
      setTitle("Follow-up");
      setDueAt(defaultDueAt());
      router.refresh();
    } catch {
      toast({ title: "Could not schedule the follow-up", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" className={triggerClassName} onClick={() => setOpen(true)}>
        <Calendar className="w-4 h-4 mr-1" aria-hidden="true" />
        Follow-up
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="schedule-followup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="schedule-followup-title" className="text-lg font-semibold">Schedule follow-up</h2>
                <p className="text-sm text-muted-foreground">Pick when to follow up and add an optional note.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="followup-due">Date & time</Label>
                <Input
                  id="followup-due"
                  ref={firstFieldRef}
                  type="datetime-local"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="followup-title">Title</Label>
                <Input
                  id="followup-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Follow-up"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="followup-note">Note</Label>
                <textarea
                  id="followup-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  placeholder="What to discuss, context, next step…"
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button size="sm" onClick={save} disabled={saving} className="gap-2">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Schedule
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
