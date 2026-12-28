"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Check, X, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { updateStudentContact } from "@/actions/student-contact";
import { CopyButton } from "@/components/leads/copy-button";

type Field = "email" | "city" | "qualification";

/**
 * Contact / background tile that can be edited inline. Mirrors the read-only
 * InfoTile look, adding a pencil that swaps in an input + save/cancel. Writes
 * through updateStudentContact (student-scoped, audited), so it works on the
 * counselor, agency and admin lead pages alike.
 */
export function EditableInfoTile({
  studentId,
  field,
  icon,
  label,
  value,
  editValue,
  canEdit,
  href,
  copy,
  inputType = "text",
  placeholder,
}: {
  studentId: string;
  field: Field;
  /** Pre-rendered icon element — must be a ReactNode, NOT a component function
   * (a Server Component cannot pass a function/component across to this Client
   * Component). Callers pass e.g. <Mail className="w-4 h-4 ..." />. */
  icon: React.ReactNode;
  label: string;
  /** What to show when not editing (e.g. "Bangalore, India"). */
  value?: string | null;
  /** The raw field value to seed the input with (e.g. just the city). */
  editValue?: string | null;
  canEdit: boolean;
  href?: string;
  copy?: boolean;
  inputType?: "text" | "email";
  placeholder?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(editValue ?? "");
  const [saving, setSaving] = useState(false);

  const v = value?.trim();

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
    setDraft(editValue ?? "");
    setEditing(false);
  };

  return (
    <div className="flex items-start gap-3 rounded-xl border p-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        {editing ? (
          <div className="mt-1 flex items-center gap-1.5">
            <Input
              type={inputType}
              value={draft}
              placeholder={placeholder}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
                if (e.key === "Escape") cancel();
              }}
              className="h-8"
              autoFocus
            />
            <Button size="sm" className="h-8 px-2" onClick={save} disabled={saving} aria-label="Save">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            </Button>
            <Button size="sm" variant="ghost" className="h-8 px-2" onClick={cancel} disabled={saving} aria-label="Cancel">
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        ) : (
          <dd className="mt-0.5 flex items-center gap-1 text-sm font-medium">
            {v ? (
              <>
                {href ? (
                  <a href={href} className="truncate hover:underline underline-offset-4">{v}</a>
                ) : (
                  <span className="truncate">{v}</span>
                )}
                {copy && <CopyButton value={v} label={`Copy ${label.toLowerCase()}`} />}
              </>
            ) : (
              <span className="font-normal text-muted-foreground">Not provided</span>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="ml-1 text-muted-foreground hover:text-foreground"
                aria-label={`Edit ${label.toLowerCase()}`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </dd>
        )}
      </div>
    </div>
  );
}
