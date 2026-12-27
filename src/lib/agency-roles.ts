// Roles an agency owner may assign to new staff. Kept in a plain module (not the
// "use server" actions file) so client components can import these constants —
// a "use server" file may only export async functions.
//
// NOTE: Agency Managers (branch managers) are not created here — they are tied
// to a branch, which only a Super Admin manages. Owners add Admins and
// Counsellors; existing managers are still edited on the staff edit page.
export const OWNER_ASSIGNABLE_ROLES = ["AGENCY_ADMIN", "AGENCY_COUNSELOR"] as const;
export type AgencyAssignableRole = (typeof OWNER_ASSIGNABLE_ROLES)[number];

export const AGENCY_ROLE_LABELS: Record<AgencyAssignableRole, string> = {
  AGENCY_ADMIN: "Agency Admin",
  AGENCY_COUNSELOR: "Counsellor",
};

// One-line access summary shown under the role picker.
export const AGENCY_ROLE_DESCRIPTIONS: Record<AgencyAssignableRole, string> = {
  AGENCY_ADMIN: "Agency-wide access, second to the owner.",
  AGENCY_COUNSELOR: "Access to their own leads only.",
};
