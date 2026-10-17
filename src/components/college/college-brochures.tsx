"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Upload, FileText, Eye, Pencil, Trash2, Check, X, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";

interface Brochure {
  id: string;
  name: string;
  createdAt: string;
}

export function CollegeBrochures({
  collegeId,
  canManage = false,
}: {
  collegeId: string;
  canManage?: boolean;
}) {
  const [brochures, setBrochures] = useState<Brochure[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const uploadRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | null>(null);

  const base = `/api/colleges/${collegeId}/brochures`;

  const load = () => {
    fetch(base)
      .then((r) => r.json())
      .then((d) => setBrochures(d.brochures ?? []))
      .catch(() => setBrochures([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [collegeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("name", file.name);
    const res = await fetch(base, { method: "POST", body: fd });
    setUploading(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      toast({ title: "Upload failed", description: d.error ?? "Try again.", variant: "destructive" });
      return;
    }
    toast({ title: "Brochure added" });
    load();
  };

  const view = async (id: string) => {
    setBusyId(id);
    const res = await fetch(`${base}/${id}`);
    setBusyId(null);
    const d = await res.json().catch(() => ({}));
    if (d.url) window.open(d.url, "_blank", "noopener,noreferrer");
    else toast({ title: "Could not open brochure", variant: "destructive" });
  };

  const saveRename = async (id: string) => {
    const name = editName.trim();
    if (!name) return;
    setBusyId(id);
    const fd = new FormData();
    fd.append("name", name);
    const res = await fetch(`${base}/${id}`, { method: "PUT", body: fd });
    setBusyId(null);
    setEditingId(null);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      toast({ title: "Rename failed", description: d.error ?? "Try again.", variant: "destructive" });
      return;
    }
    toast({ title: "Brochure renamed" });
    load();
  };

  const handleReplace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const id = replaceTarget.current;
    e.target.value = "";
    replaceTarget.current = null;
    if (!file || !id) return;
    setBusyId(id);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`${base}/${id}`, { method: "PUT", body: fd });
    setBusyId(null);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      toast({ title: "Replace failed", description: d.error ?? "Try again.", variant: "destructive" });
      return;
    }
    toast({ title: "Brochure file replaced" });
    load();
  };

  const remove = async (id: string, name: string) => {
    if (!window.confirm(`Delete brochure "${name}"? This cannot be undone.`)) return;
    setBusyId(id);
    const res = await fetch(`${base}/${id}`, { method: "DELETE" });
    setBusyId(null);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      toast({ title: "Delete failed", description: d.error ?? "Try again.", variant: "destructive" });
      return;
    }
    toast({ title: "Brochure deleted" });
    load();
  };

  return (
    <div className="rounded-lg border bg-card">
      <div className="px-5 py-3 border-b flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-muted-foreground" />
          <h2 className="font-semibold text-sm">Brochures{!loading && ` (${brochures.length})`}</h2>
        </div>
        {canManage && (
          <>
            <input
              ref={uploadRef}
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.docx"
              onChange={handleUpload}
            />
            <Button size="sm" variant="outline" disabled={uploading} onClick={() => uploadRef.current?.click()}>
              {uploading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Upload className="w-4 h-4 mr-1" />}
              {uploading ? "Uploading…" : "Add brochure"}
            </Button>
            <input
              ref={replaceRef}
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.docx"
              onChange={handleReplace}
            />
          </>
        )}
      </div>

      {canManage && (
        <p className="px-5 pt-2.5 text-xs text-muted-foreground">
          Accepted formats: <span className="font-medium">PDF, JPG, PNG or DOCX</span> · up to <span className="font-medium">20&nbsp;MB</span> each.
        </p>
      )}

      {loading ? (
        <div className="py-8 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" /></div>
      ) : brochures.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted-foreground text-center">
          No brochures {canManage ? "yet. Use “Add brochure” to upload a PDF, image or Word file." : "available."}
        </p>
      ) : (
        <ul className="divide-y">
          {brochures.map((b) => (
            <li key={b.id} className="px-5 py-3 flex items-center justify-between gap-3 flex-wrap">
              {editingId === b.id ? (
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <Input
                    value={editName}
                    autoFocus
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") saveRename(b.id); if (e.key === "Escape") setEditingId(null); }}
                    className="h-8"
                  />
                  <Button size="icon" variant="ghost" className="h-8 w-8" disabled={busyId === b.id} onClick={() => saveRename(b.id)}>
                    <Check className="w-4 h-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditingId(null)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{b.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Added {new Date(b.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                </div>
              )}

              {editingId !== b.id && (
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" disabled={busyId === b.id} onClick={() => view(b.id)}>
                    {busyId === b.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4 mr-1" />} View
                  </Button>
                  {canManage && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => { setEditingId(b.id); setEditName(b.name); }}
                      >
                        <Pencil className="w-4 h-4 mr-1" /> Rename
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === b.id}
                        onClick={() => { replaceTarget.current = b.id; replaceRef.current?.click(); }}
                      >
                        <RefreshCw className="w-4 h-4 mr-1" /> Replace
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:text-red-700"
                        disabled={busyId === b.id}
                        onClick={() => remove(b.id, b.name)}
                      >
                        <Trash2 className="w-4 h-4 mr-1" /> Delete
                      </Button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
