"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Briefcase, Loader2, MapPin, UserRound } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { GeoPicker, type GeoValue } from "@/components/sugg-branches/geo-picker";

const NONE_ID = "__none__";

// National ID types offered per country (keyed by country code). Falls back to
// a generic list for any other country.
const ID_TYPES_BY_COUNTRY: Record<string, string[]> = {
  IN: ["Aadhaar Card", "PAN Card", "Passport No."],
  AE: ["Emirates ID (EID)", "Passport No."],
};
const DEFAULT_ID_TYPES = ["Passport No.", "National ID", "Other"];

const SPECIALIZATIONS: { value: string; label: string }[] = [
  { value: "DOMESTIC_ADMISSIONS", label: "Domestic Admissions" },
  { value: "STUDY_ABROAD", label: "Study Abroad" },
  { value: "MEDICAL", label: "Medical" },
  { value: "ENGINEERING", label: "Engineering" },
  { value: "MANAGEMENT", label: "Management" },
  { value: "OTHER", label: "Other" },
];

interface CountryOption {
  id: string;
  countryName: string;
  countryCode: string;
}

export interface AgencyFormData {
  id?: string;
  name: string;
  email: string;
  phone: string | null;
  website: string | null;
  registrationNumber: string | null;
  ownerName: string | null;
  ownerMobile: string | null;
  ownerEmail: string | null;
  nationalIdType: string | null;
  nationalIdNumber: string | null;
  specialization?: string[];
  headquarters: string | null;
  address: string | null;
  city: string | null;
  countryId: string | null;
  stateId: string | null;
  districtId: string | null;
  isActive?: boolean;
  approvalStatus?: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED" | "ARCHIVED";
}

export function AgencyForm({
  agency,
  afterCreateHref,
  suggBranches,
}: {
  agency?: AgencyFormData;
  /** Where to go after a successful create (default: the admin agency area). */
  afterCreateHref?: string;
  /** When provided (Super Admin create), lets the agency be mapped to a branch. */
  suggBranches?: { id: string; branchName: string }[];
}) {
  const router = useRouter();
  const isEdit = Boolean(agency?.id);
  const [suggBranchId, setSuggBranchId] = useState<string>(NONE_ID);

  const [name, setName] = useState(agency?.name ?? "");
  const [email, setEmail] = useState(agency?.email ?? "");
  const [phone, setPhone] = useState(agency?.phone ?? "");
  const [website, setWebsite] = useState(agency?.website ?? "");
  const [registrationNumber, setRegistrationNumber] = useState(agency?.registrationNumber ?? "");
  const [ownerName, setOwnerName] = useState(agency?.ownerName ?? "");
  const [ownerMobile, setOwnerMobile] = useState(agency?.ownerMobile ?? "");
  const [ownerEmail, setOwnerEmail] = useState(agency?.ownerEmail ?? "");
  const [nationalIdType, setNationalIdType] = useState<string | null>(agency?.nationalIdType ?? null);
  const [nationalIdNumber, setNationalIdNumber] = useState(agency?.nationalIdNumber ?? "");
  const [specialization, setSpecialization] = useState<string[]>(agency?.specialization ?? []);
  const [headquarters, setHeadquarters] = useState(agency?.headquarters ?? "");
  const [address, setAddress] = useState(agency?.address ?? "");
  const [city, setCity] = useState(agency?.city ?? "");
  const [approvalStatus, setApprovalStatus] = useState(agency?.approvalStatus ?? "PENDING");
  const [geo, setGeo] = useState<GeoValue>({
    countryId: agency?.countryId ?? null,
    stateId: agency?.stateId ?? null,
    districtId: agency?.districtId ?? null,
  });
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Load countries so we can offer country-specific National ID types.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/geo/countries")
      .then((r) => r.json())
      .then((d) => !cancelled && setCountries(d.countries ?? []))
      .catch(() => !cancelled && setCountries([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const idTypes = useMemo(() => {
    const code = countries.find((c) => c.id === geo.countryId)?.countryCode;
    return (code && ID_TYPES_BY_COUNTRY[code]) || DEFAULT_ID_TYPES;
  }, [countries, geo.countryId]);

  // Reset the National ID type when the country changes, since the available
  // options differ by country.
  const handleGeoChange = (next: GeoValue) => {
    if (next.countryId !== geo.countryId) setNationalIdType(null);
    setGeo(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast({ title: "Agency name is required", variant: "destructive" });
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      toast({ title: "A valid email is required", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        website: website.trim() || null,
        registrationNumber: registrationNumber.trim() || null,
        ownerName: ownerName.trim() || null,
        ownerMobile: ownerMobile.trim() || null,
        ownerEmail: ownerEmail.trim() || (isEdit ? null : ""),
        nationalIdType: nationalIdType || null,
        nationalIdNumber: nationalIdNumber.trim() || null,
        specialization,
        headquarters: headquarters.trim() || null,
        address: address.trim() || null,
        city: city.trim() || null,
        countryId: geo.countryId,
        stateId: geo.stateId,
        districtId: geo.districtId,
        ...(isEdit ? { approvalStatus } : {}),
        ...(!isEdit && suggBranches && suggBranchId !== NONE_ID ? { suggBranchId } : {}),
      };

      const res = await fetch(
        isEdit ? `/api/admin/agencies/${agency!.id}` : "/api/admin/agencies",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Error", description: data.error ?? "Request failed", variant: "destructive" });
        return;
      }

      if (!isEdit && data.coveringSuggBranch) {
        toast({
          title: "Agency created",
          description: `Routed to ${data.coveringSuggBranch.branchName} by territory.`,
        });
      } else if (!isEdit) {
        toast({
          title: "Agency created",
          description: "No Sugg Branch covers this territory — added to the unassigned queue.",
        });
      } else {
        toast({ title: "Agency updated" });
      }

      const id = data.agency?.id ?? agency?.id;
      if (!isEdit && afterCreateHref) {
        router.push(afterCreateHref);
      } else {
        router.push(id ? `/admin/agencies/${id}` : "/admin/agencies");
      }
      router.refresh();
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">{isEdit ? "Edit Agency" : "New Agency"}</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {isEdit
            ? "Update the agency's profile and status."
            : "The covering Sugg Branch is resolved automatically from the agency's location."}
        </p>
      </div>

      <div className="rounded-lg border bg-card p-5 space-y-4">
        <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
          <Briefcase className="w-4 h-4" /> Agency information
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Agency Name *</Label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. EduVision Consultants" />
          </div>
          <div className="space-y-1.5">
            <Label>Email *</Label>
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contact@agency.com" />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98xxxxxxx" />
          </div>
          <div className="space-y-1.5">
            <Label>Website</Label>
            <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://agency.com" />
          </div>
          <div className="space-y-1.5">
            <Label>Registration Number</Label>
            <Input value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} placeholder="Optional" />
          </div>
          {isEdit && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Approval Status</Label>
              <Select value={approvalStatus} onValueChange={(v) => setApprovalStatus(v as typeof approvalStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="SUSPENDED">Suspended</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-lg border bg-card p-5 space-y-4">
        <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
          <MapPin className="w-4 h-4" /> Location
        </h2>
        <p className="text-xs text-muted-foreground">
          Location determines the covering Sugg Branch. On create it is resolved automatically; you
          can also map it manually from the agency page.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Headquarters</Label>
            <Input value={headquarters} onChange={(e) => setHeadquarters(e.target.value)} placeholder="City / region" />
          </div>
          <div className="space-y-1.5">
            <Label>City</Label>
            <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Address</Label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street address" />
          </div>
        </div>
        <GeoPicker value={geo} onChange={handleGeoChange} />

        {!isEdit && suggBranches && (
          <div className="space-y-1.5 border-t pt-4">
            <Label>Map to Sugg Branch</Label>
            <Select value={suggBranchId} onValueChange={setSuggBranchId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_ID}>Auto (resolve from location)</SelectItem>
                {suggBranches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.branchName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Leave on Auto to route by territory, or pick a branch to map this agency to it directly.
            </p>
          </div>
        )}
      </div>

      <div className="rounded-lg border bg-card p-5 space-y-4">
        <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
          <UserRound className="w-4 h-4" /> Owner &amp; identity
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Owner Name</Label>
            <Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Full name of the agency owner" />
          </div>
          <div className="space-y-1.5">
            <Label>Owner Mobile Number</Label>
            <Input value={ownerMobile} onChange={(e) => setOwnerMobile(e.target.value)} placeholder="+91 98xxxxxxx" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Owner Email {!isEdit && <span className="text-muted-foreground">(creates the owner login)</span>}</Label>
            <Input type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="owner@agency.com" />
          </div>
          <div className="space-y-1.5">
            <Label>National ID Type</Label>
            <Select
              value={nationalIdType ?? NONE_ID}
              onValueChange={(v) => setNationalIdType(v === NONE_ID ? null : v)}
              disabled={!geo.countryId}
            >
              <SelectTrigger>
                <SelectValue placeholder={geo.countryId ? "Select ID type" : "Select a country first"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_ID}>—</SelectItem>
                {idTypes.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>National ID Number</Label>
            <Input
              value={nationalIdNumber}
              onChange={(e) => setNationalIdNumber(e.target.value)}
              placeholder="ID document number"
            />
          </div>
        </div>
        <div className="space-y-1.5 border-t pt-4">
          <Label>Specialization</Label>
          <div className="flex flex-wrap gap-2">
            {SPECIALIZATIONS.map((s) => {
              const on = specialization.includes(s.value);
              return (
                <button
                  key={s.value}
                  type="button"
                  onClick={() =>
                    setSpecialization((prev) =>
                      prev.includes(s.value) ? prev.filter((x) => x !== s.value) : [...prev, s.value]
                    )
                  }
                  className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                    on ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isLoading}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {isEdit ? "Save changes" : "Create Agency"}
        </Button>
      </div>
    </form>
  );
}
