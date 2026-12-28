"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Check, X, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { updateStudentContact } from "@/actions/student-profile";

type Field = "email" | "city" | "qualification";

/**
 * Compact inline editor for a single student field, sized to sit in a table
 * cell / definition-list value. Writes through updateStudentContact.
 */
export function EditableField({
  studentId,
  field,
  value,
  canEdit = true,
  inputType = "text",
  placeholder,
}: {
  studentId: string;
  field: Field;
  value?: string | null;
  canEdit?: boolean;
  inputType?: "text" | "email";
  placeholder?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const [saving, setSaving] = useState(false);

  const v = value?.trim();
  const label = field === "email" ? "Email" : field === "city" ? "City" : "Qualification";

  const save = async () => {
    setSaving(true);
    try {
      const res = await updateStudentContact(studentId, { [field]: draft.trim() || null });
      if (res?.error) {
        toast({ title: "Error", description: res.error, variant: "destructive" });
        return;
      }
      toast({ title: `${label} updated` });
      setEditing(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => {
    setDraft(value ?? "");
    setEditing(false);
  };

  if (editing) {
    return (
      <span className="flex items-center gap-1.5">
        <Input
          type={inputType}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") cancel();
          }}
          className="h-7 w-56 max-w-full"
          autoFocus
        />
        <Button size="sm" className="h-7 px-2" onClick={save} disabled={saving} aria-label="Save">
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
        </Button>
        <Button size="sm" variant="ghost" className="h-7 px-2" onClick={cancel} disabled={saving} aria-label="Cancel">
          <X className="w-3.5 h-3.5" />
        </Button>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      {v ? <span>{v}</span> : <span className="text-muted-foreground">—</span>}
      {canEdit && (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="text-muted-foreground hover:text-foreground"
          aria-label={`Edit ${label.toLowerCase()}`}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}
    </span>
  );
}
