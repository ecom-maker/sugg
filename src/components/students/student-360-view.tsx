"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  User, Phone, Mail, MapPin, MessageSquare, PhoneCall, StickyNote, Calendar,
  GraduationCap, FileText, Clock, ListChecks, Shield, Loader2, Building2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CONSENT_LABELS } from "@/lib/consent";
import { StudentDocumentsTab } from "./student-documents-tab";
import { StudentEducationTab } from "./student-education-tab";
import { StudentShortlistTab } from "./student-shortlist-tab";
import { ScheduleFollowupDialog } from "@/components/leads/schedule-followup-dialog";
import { StudentConsentTab } from "./student-consent-tab";
import { StudentTimelineTab } from "./student-timeline-tab";

export interface ProfileData {
  header: {
    id: string;
    name: string;
    mobile: string;
    mobileDisplay: string;
    email: string | null;
    source: string;
    agency: { name: string } | null;
    branch: { branchName: string } | null;
    counselor: { fullName: string } | null;
    leadStatus: string | null;
    leadScore: number | null;
    geoBreadcrumb: string[];
    consents: Record<string, boolean>;
    documentCount: number;
    nextFollowup: { title: string; dueAt: string } | null;
  };
  overview: {
    educationLevel: string | null;
    qualification: string | null;
    interestedCourse: string | null;
    preferredCollege: string | null;
    preferredCountry: string | null;
    budget: number | null;
    shortlistedCollege: string | null;
    shortlists: Array<{ id: string; priority: number; status: string; course: { name: string }; college: { name: string } }>;
    applications: Array<{ id: string; status: string; college: { name: string }; course: { name: string } }>;
    education: Array<{ educationLevel: string; institutionName: string; scoreValue: number }>;
    testScores: Array<{ testType: string; overallScore: number }>;
  };
}

const STATUS_COLORS: Record<string, string> = {
  NEW: "bg-blue-100 text-blue-800",
  CONTACTED: "bg-yellow-100 text-yellow-800",
  QUALIFIED: "bg-purple-100 text-purple-800",
  COLLEGE_SHORTLISTED: "bg-indigo-100 text-indigo-800",
  APPLICATION_SUBMITTED: "bg-orange-100 text-orange-800",
  ADMISSION_CONFIRMED: "bg-green-100 text-green-800",
  LOST: "bg-red-100 text-red-800",
};

export function Student360View({
  studentId,
  isSuperAdmin = false,
  embedded = false,
  noteHref,
  followUpHref,
  followUpLeadId,
  initialData,
}: {
  studentId: string;
  isSuperAdmin?: boolean;
  /**
   * Embedded inside a page that already shows the student's name, contact,
   * status and score (e.g. the counselor lead page). Swaps the big header for a
   * compact summary so nothing is repeated, while keeping every other field.
   */
  embedded?: boolean;
  /** Embedded only: where "Add Note" should take the user (e.g. "#notes"). */
  noteHref?: string;
  /** Embedded only: where "Follow-up" should take the user (e.g. "#update-status"). */
  followUpHref?: string;
  /** When set, the "Follow-up" button opens a schedule dialog for this lead. */
  followUpLeadId?: string;
  /** Optional pre-fetched profile; when given, the client fetch is skipped. */
  initialData?: ProfileData;
}) {
  const [data, setData] = useState<ProfileData | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);

  useEffect(() => {
    if (initialData) return;
    fetch(`/api/students/${studentId}/profile`)
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [studentId, initialData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data?.header) {
    return <p className="text-center py-20 text-muted-foreground">Student not found or access denied.</p>;
  }

  const { header, overview } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      {embedded ? (
        <div className="rounded-xl border bg-muted/30 p-4 space-y-4">
          {/* Quick actions toolbar */}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/counselor/whatsapp?student=${studentId}`}><MessageSquare className="w-4 h-4 mr-1" aria-hidden="true" />WhatsApp</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`tel:${header.mobile}`}><PhoneCall className="w-4 h-4 mr-1" aria-hidden="true" />Log Call</a>
            </Button>
            {noteHref ? (
              <Button variant="outline" size="sm" asChild>
                <a href={noteHref}><StickyNote className="w-4 h-4 mr-1" aria-hidden="true" />Add Note</a>
              </Button>
            ) : (
              <Button variant="outline" size="sm"><StickyNote className="w-4 h-4 mr-1" aria-hidden="true" />Add Note</Button>
            )}
            {followUpLeadId ? (
              <ScheduleFollowupDialog leadId={followUpLeadId} />
            ) : followUpHref ? (
              <Button variant="outline" size="sm" asChild>
                <a href={followUpHref}><Calendar className="w-4 h-4 mr-1" aria-hidden="true" />Follow-up</a>
              </Button>
            ) : (
              <Button variant="outline" size="sm"><Calendar className="w-4 h-4 mr-1" aria-hidden="true" />Follow-up</Button>
            )}
          </div>

          {/* Key facts */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm border-t pt-4">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Region</dt>
                <dd className="break-words">{header.geoBreadcrumb.length > 0 ? header.geoBreadcrumb.join(" → ") : <span className="text-muted-foreground">Not set</span>}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <User className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Counselor</dt>
                <dd className="break-words">{header.counselor ? <span className="font-medium">{header.counselor.fullName}</span> : <span className="text-muted-foreground">None</span>}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Building2 className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Agency &amp; branch</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {header.agency || header.branch ? (
                    <>
                      {header.agency && <Badge variant="outline">{header.agency.name}</Badge>}
                      {header.branch && <Badge variant="outline">{header.branch.branchName}</Badge>}
                    </>
                  ) : (
                    <span className="text-muted-foreground">Direct (no agency)</span>
                  )}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <FileText className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Documents</dt>
                <dd>{header.documentCount} on file</dd>
              </div>
            </div>
          </dl>

          {/* Consents */}
          {Object.keys(header.consents).length > 0 && (
            <div className="border-t pt-4">
              <p className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1"><Shield className="w-3.5 h-3.5" aria-hidden="true" />Consents</p>
              <ul className="flex flex-wrap gap-1.5">
                {Object.entries(header.consents).map(([key, ok]) => (
                  <li key={key} className={`text-xs px-2 py-0.5 rounded-full ${ok ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                    {key.replace(/([A-Z])/g, " $1").trim()}
                    <span className="sr-only">{ok ? " (given)" : " (not given)"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="w-7 h-7 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">{header.name}</h1>
                <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" />{header.mobileDisplay}</span>
                  {header.email && <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" />{header.email}</span>}
                  {header.geoBreadcrumb.length > 0 && (
                    <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{header.geoBreadcrumb.join(" → ")}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  <Badge variant="outline">{header.source.replace("_", " ")}</Badge>
                  {header.leadStatus && (
                    <Badge className={STATUS_COLORS[header.leadStatus] ?? ""}>{header.leadStatus.replace(/_/g, " ")}</Badge>
                  )}
                  {header.leadScore != null && <Badge variant="secondary">Score: {header.leadScore}</Badge>}
                  {header.agency && <Badge variant="outline">{header.agency.name}</Badge>}
                  {header.branch && <Badge variant="outline">{header.branch.branchName}</Badge>}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {Object.entries(header.consents).map(([key, ok]) => (
                    <span key={key} className={`text-xs px-2 py-0.5 rounded-full ${ok ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                      {key.replace(/([A-Z])/g, " $1").trim()}
                    </span>
                  ))}
                </div>
                {header.counselor && (
                  <p className="text-xs text-muted-foreground mt-1">Counselor: {header.counselor.fullName}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/counselor/whatsapp?student=${studentId}`}><MessageSquare className="w-4 h-4 mr-1" />WhatsApp</Link>
              </Button>
              <Button variant="outline" size="sm"><PhoneCall className="w-4 h-4 mr-1" />Log Call</Button>
              <Button variant="outline" size="sm"><StickyNote className="w-4 h-4 mr-1" />Add Note</Button>
              <Button variant="outline" size="sm"><Calendar className="w-4 h-4 mr-1" />Follow-up</Button>
            </div>
          </div>
        </CardContent>
      </Card>
      )}

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="education">Education</TabsTrigger>
          <TabsTrigger value="documents">Documents ({header.documentCount})</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="applications">Applications</TabsTrigger>
          <TabsTrigger value="shortlist">Shortlist</TabsTrigger>
          <TabsTrigger value="consent">Consent</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Intake Hints</CardTitle></CardHeader>
              <CardContent className="text-sm space-y-1">
                <p><span className="text-muted-foreground">Education:</span> {overview.educationLevel ?? "—"} / {overview.qualification ?? "—"}</p>
                <p><span className="text-muted-foreground">Interested:</span> {overview.interestedCourse ?? "—"}</p>
                <p><span className="text-muted-foreground">Preferred College:</span> {overview.preferredCollege ?? "—"}</p>
                <p><span className="text-muted-foreground">Country:</span> {overview.preferredCountry ?? "—"}</p>
                {overview.budget && <p><span className="text-muted-foreground">Budget:</span> ₹{Number(overview.budget).toLocaleString()}</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Next Follow-up</CardTitle></CardHeader>
              <CardContent className="text-sm">
                {header.nextFollowup ? (
                  <p>{header.nextFollowup.title} — due {new Date(header.nextFollowup.dueAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</p>
                ) : (
                  <p className="text-muted-foreground">No pending follow-ups</p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><ListChecks className="w-4 h-4" />Active Shortlist</CardTitle></CardHeader>
            <CardContent>
              {(() => {
                const courseShortlists = overview.shortlists.filter((s) => s.status === "SHORTLISTED");
                const college = overview.shortlistedCollege?.trim();
                if (!college && courseShortlists.length === 0) {
                  return <p className="text-sm text-muted-foreground">No colleges or courses shortlisted yet.</p>;
                }
                return (
                  <div className="space-y-2">
                    {college && (
                      <div className="flex items-center gap-2 text-sm">
                        <Building2 className="w-4 h-4 text-muted-foreground shrink-0" />
                        <span className="font-medium">{college}</span>
                        <span className="text-xs text-muted-foreground">shortlisted college</span>
                      </div>
                    )}
                    {courseShortlists.length > 0 && (
                      <ul className="space-y-2">
                        {courseShortlists.map((s) => (
                          <li key={s.id} className="flex items-center gap-2 text-sm">
                            <Badge variant="outline">#{s.priority}</Badge>
                            <span>{s.course.name}</span>
                            <span className="text-muted-foreground">@ {s.college.name}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="education"><StudentEducationTab studentId={studentId} /></TabsContent>
        <TabsContent value="documents"><StudentDocumentsTab studentId={studentId} /></TabsContent>
        <TabsContent value="timeline"><StudentTimelineTab studentId={studentId} /></TabsContent>
        <TabsContent value="applications">
          <Card>
            <CardContent className="pt-4">
              {overview.applications.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No applications yet.</p>
              ) : (
                <ul className="divide-y">
                  {overview.applications.map((a) => (
                    <li key={a.id} className="py-3 flex justify-between text-sm">
                      <span>{a.course.name} @ {a.college.name}</span>
                      <Badge variant="outline">{a.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="shortlist"><StudentShortlistTab studentId={studentId} /></TabsContent>
        <TabsContent value="consent"><StudentConsentTab studentId={studentId} /></TabsContent>
      </Tabs>
    </div>
  );
}
