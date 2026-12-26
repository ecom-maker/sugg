"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, UserPlus, X, GraduationCap, MapPin, Search, ExternalLink, Plus, Check } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { FeeRangeSlider } from "@/components/ui/fee-range-slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface CatalogCourse {
  id: string;
  name: string;
  degreeType: string;
}

interface Rec {
  courseId: string;
  collegeId: string;
  collegeName: string;
  location: string;
  courseName: string;
  degreeType: string;
  fee: number | null;
}

export interface LeadCaptureInitial {
  name?: string;
  mobile?: string;
  email?: string;
  city?: string;
  qualification?: string;
  expectedClosingDate?: string;
  feeMin?: number;
  feeMax?: number;
  courses?: string[];
  preferredColleges?: string[];
}

interface Props {
  /** Server action that creates/updates the lead from FormData. */
  action: (formData: FormData) => Promise<{ error?: unknown; success?: boolean; leadId?: string } | void>;
  /** Where to go after a successful submit. */
  redirectTo: string;
  /** Optional branch targeting (e.g. an agency owner/admin picking a branch). */
  branchOptions?: { value: string; label: string }[];
  /** "create" (default) or "edit" — edit prefills and relaxes the closing-date requirement. */
  mode?: "create" | "edit";
  /** Prefilled values for edit mode. */
  initial?: LeadCaptureInitial;
  title?: string;
  subtitle?: string;
}

function money(n: number | null) {
  if (n == null) return "Fee N/A";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

const MAX_FEE = 5000000; // ₹50 lakh cap for the Max Fees slider
const FEE_STEP = 25000;

export function LeadCaptureForm({ action, redirectTo, branchOptions, mode = "create", initial, title, subtitle }: Props) {
  const router = useRouter();
  const isEdit = mode === "edit";
  const [name, setName] = useState(initial?.name ?? "");
  const [mobile, setMobile] = useState(initial?.mobile ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [qualification, setQualification] = useState(initial?.qualification ?? "");
  const [expectedClosingDate, setExpectedClosingDate] = useState(initial?.expectedClosingDate ?? "");
  const [branchId, setBranchId] = useState("");
  const [feeMin, setFeeMin] = useState(initial?.feeMin ?? 0);
  const [feeMax, setFeeMax] = useState(initial?.feeMax ?? MAX_FEE);
  const [courses, setCourses] = useState<string[]>(initial?.courses ?? []);
  const [courseInput, setCourseInput] = useState("");
  const [courseResults, setCourseResults] = useState<CatalogCourse[]>([]);
  const [courseOpen, setCourseOpen] = useState(false);
  const [courseLoading, setCourseLoading] = useState(false);
  const courseBoxRef = useRef<HTMLDivElement>(null);
  const [preferredColleges, setPreferredColleges] = useState<string[]>(initial?.preferredColleges ?? []);
  const [preferredInput, setPreferredInput] = useState("");
  const [loading, setLoading] = useState(false);

  const togglePreferred = (nameRaw: string) => {
    const c = nameRaw.trim();
    if (!c) return;
    setPreferredColleges((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]));
  };
  const addPreferredManual = () => {
    const c = preferredInput.trim();
    if (c && !preferredColleges.includes(c)) setPreferredColleges((s) => [...s, c]);
    setPreferredInput("");
  };
  const removePreferred = (c: string) => setPreferredColleges((s) => s.filter((x) => x !== c));

  const [recs, setRecs] = useState<Rec[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);

  const addCourse = (nameRaw: string) => {
    const c = nameRaw.trim();
    if (c && !courses.includes(c)) setCourses((s) => [...s, c]);
    setCourseInput("");
    setCourseResults([]);
    setCourseOpen(false);
  };
  const removeCourse = (c: string) => setCourses((s) => s.filter((x) => x !== c));

  // Autocomplete interested courses from the standardised course catalog.
  useEffect(() => {
    if (courseInput.trim().length < 1) {
      setCourseResults([]);
      return;
    }
    let cancelled = false;
    setCourseLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/course-catalog?q=${encodeURIComponent(courseInput)}`)
        .then((r) => r.json())
        .then((d) => {
          if (cancelled) return;
          setCourseResults(d.courses ?? []);
          setCourseOpen(true);
        })
        .catch(() => {})
        .finally(() => !cancelled && setCourseLoading(false));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [courseInput]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (courseBoxRef.current && !courseBoxRef.current.contains(e.target as Node)) setCourseOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    if (courses.length === 0) {
      setRecs([]);
      return;
    }
    let cancelled = false;
    setRecsLoading(true);
    const t = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ courses: courses.join(",") });
        if (feeMin > 0) params.set("min", String(feeMin));
        if (feeMax < MAX_FEE) params.set("max", String(feeMax));
        const r = await fetch(`/api/sugg-branch/recommended-colleges?${params}`);
        const d = await r.json();
        if (!cancelled) setRecs(d.colleges ?? []);
      } catch {
        if (!cancelled) setRecs([]);
      } finally {
        if (!cancelled) setRecsLoading(false);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [courses, feeMin, feeMax]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || mobile.trim().length < 10) {
      toast({ title: "Name and a valid mobile number are required", variant: "destructive" });
      return;
    }
    if (!isEdit && !expectedClosingDate) {
      toast({ title: "Expected closing date is required", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.set("name", name.trim());
      fd.set("mobile", mobile.trim());
      fd.set("email", email.trim());
      fd.set("city", city.trim());
      fd.set("qualification", qualification.trim());
      fd.set("expectedClosingDate", expectedClosingDate);
      fd.set("budget", feeMax > 0 && feeMax < MAX_FEE ? String(feeMax) : "");
      fd.set("budgetMin", feeMin > 0 ? String(feeMin) : "");
      fd.set("interestedCourse", courses.join(", "));
      fd.set("preferredCollege", preferredColleges.join(", "));
      if (branchId) fd.set("branchId", branchId);
      fd.set("source", "MANUAL_ENTRY");
      const res = await action(fd);
      if (res && "error" in res && res.error) {
        const msg =
          typeof res.error === "object"
            ? (Object.values(res.error as Record<string, unknown>).flat().filter(Boolean)[0] as string)
            : String(res.error);
        toast({ title: "Error", description: msg ?? "Could not add lead", variant: "destructive" });
        return;
      }
      toast({ title: isEdit ? "Lead updated" : "Lead added" });
      router.push(redirectTo);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">{title ?? (isEdit ? "Edit Lead" : "Add Lead")}</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {subtitle ?? (isEdit ? "Update this student lead." : "Create a new student lead.")}
        </p>
      </div>

      <div className="rounded-lg border bg-card p-5 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Name *</Label>
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Student name" />
        </div>
        <div className="space-y-1.5">
          <Label>Mobile *</Label>
          <Input required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+91 98xxxxxxxx" />
        </div>
        <div className="space-y-1.5">
          <Label>Email</Label>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
        </div>
        <div className="space-y-1.5">
          <Label>City</Label>
          <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" />
        </div>
        <div className="space-y-1.5">
          <Label>Qualification</Label>
          <Input value={qualification} onChange={(e) => setQualification(e.target.value)} placeholder="e.g. 12th, Diploma" />
        </div>
        <div className="space-y-1.5">
          <Label>Expected Closing Date {!isEdit && "*"}</Label>
          <Input type="date" required={!isEdit} value={expectedClosingDate} onChange={(e) => setExpectedClosingDate(e.target.value)} />
        </div>
        {branchOptions && branchOptions.length > 0 && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Branch</Label>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger><SelectValue placeholder="Select a branch (optional)" /></SelectTrigger>
              <SelectContent>
                {branchOptions.map((b) => (
                  <SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="sm:col-span-2">
          <FeeRangeSlider
            minValue={feeMin}
            maxValue={feeMax}
            onChange={(mn, mx) => { setFeeMin(mn); setFeeMax(mx); }}
            cap={MAX_FEE}
            step={FEE_STEP}
            label="Fee Range"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2" ref={courseBoxRef}>
          <Label>Interested Courses</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              className="pl-9"
              value={courseInput}
              onChange={(e) => setCourseInput(e.target.value)}
              onFocus={() => courseResults.length > 0 && setCourseOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (courseResults[0]) addCourse(courseResults[0].name);
                }
              }}
              placeholder="Search the standard course list…"
            />
            {courseLoading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
            )}
            {courseOpen && courseResults.length > 0 && (
              <div className="absolute z-20 mt-1 w-full rounded-md border bg-popover shadow-md max-h-64 overflow-auto">
                {courseResults.map((c) => {
                  const already = courses.includes(c.name);
                  return (
                    <button
                      type="button"
                      key={c.id}
                      disabled={already}
                      onClick={() => addCourse(c.name)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center justify-between disabled:opacity-50"
                    >
                      <span>{c.name}</span>
                      <span className="text-xs text-muted-foreground">{already ? "Added" : c.degreeType}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Select from the standard course list to keep courses consistent.</p>
          {courses.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {courses.map((c) => (
                <Badge key={c} variant="secondary" className="gap-1 pr-1">
                  {c}
                  <button type="button" onClick={() => removeCourse(c)} className="hover:text-destructive">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label>Preferred Colleges</Label>
          <div className="flex gap-2">
            <Input
              value={preferredInput}
              onChange={(e) => setPreferredInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addPreferredManual();
                }
              }}
              placeholder="Add a college, or pick from Recommended below"
            />
            <Button type="button" variant="outline" onClick={addPreferredManual} className="gap-1 shrink-0">
              <Plus className="w-4 h-4" /> Add
            </Button>
          </div>
          {preferredColleges.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {preferredColleges.map((c) => (
                <Badge key={c} variant="secondary" className="gap-1 pr-1">
                  {c}
                  <button type="button" onClick={() => removePreferred(c)} className="hover:text-destructive">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      {courses.length > 0 && (
        <div className="rounded-lg border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-muted-foreground" />
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Recommended Colleges</h2>
            {recsLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
          </div>
          <p className="text-xs text-muted-foreground">
            Colleges offering the interested course{courses.length > 1 ? "s" : ""}
            {feeMin > 0 || feeMax < MAX_FEE ? ` with fees ₹${feeMin.toLocaleString("en-IN")}–${feeMax >= MAX_FEE ? "Max" : `₹${feeMax.toLocaleString("en-IN")}`}` : ""}. Select colleges to add them to preferred, or open one in a new tab.
          </p>
          {recs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-3">
              {recsLoading ? "Searching…" : "No matching colleges found. Try a different course name or budget."}
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {recs.map((r) => {
                const selected = preferredColleges.includes(r.collegeName);
                return (
                  <div
                    key={r.courseId}
                    className={`rounded-md border p-3 transition-colors ${selected ? "border-primary bg-primary/5" : ""}`}
                  >
                    <p className="font-medium text-sm">{r.collegeName}</p>
                    <p className="text-xs text-muted-foreground">{r.courseName} · {r.degreeType.replace(/_/g, " ")}</p>
                    <div className="flex items-center justify-between mt-1.5 text-xs">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <MapPin className="w-3 h-3" />{r.location || "—"}
                      </span>
                      <span className="font-medium">{money(r.fee)}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-2.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        onClick={() => togglePreferred(r.collegeName)}
                        className="h-7 gap-1 text-xs"
                      >
                        {selected ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        {selected ? "Preferred" : "Select as preferred"}
                      </Button>
                      <a
                        href={`/colleges/${r.collegeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" /> View
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={loading}>Cancel</Button>
        <Button type="submit" disabled={loading} className="gap-2">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
          {isEdit ? "Save changes" : "Add Lead"}
        </Button>
      </div>
    </form>
  );
}
