"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { addLeadNote } from "@/actions/leads";

/**
 * Free-form note composer for a lead. Same behaviour as the "Add a note" box in
 * <LeadActions>, split out so the lead page can place it at the top of the notes feed.
 * Ctrl/Cmd + Enter saves.
 */
export function LeadNoteComposer({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!note.trim()) return;
    setSaving(true);
    try {
      const res = await addLeadNote(leadId, note.trim());
      if (res?.error) {
        toast({ title: "Error", description: res.error, variant: "destructive" });
        return;
      }
      setNote("");
      toast({ title: "Note added" });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border bg-background p-3 focus-within:ring-2 focus-within:ring-ring/40 transition-shadow">
      <Label htmlFor={`note-composer-${leadId}`} className="sr-only">
        Add a note
      </Label>
      <textarea
        id={`note-composer-${leadId}`}
        className="block w-full min-h-[72px] resize-y bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void save();
          }
        }}
        placeholder="Log a call, follow-up, or observation…"
      />
      <div className="flex items-center justify-between gap-2 pt-2">
        <span className="text-xs text-muted-foreground hidden sm:inline">Ctrl + Enter to save</span>
        <Button size="sm" onClick={save} disabled={saving || !note.trim()} className="gap-2 ml-auto">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquarePlus className="w-4 h-4" />}
          Add note
        </Button>
      </div>
    </div>
  );
}
