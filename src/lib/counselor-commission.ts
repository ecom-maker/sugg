import type { CounselorCommissionBasis } from "@prisma/client";

/**
 * Compute a counselor's commission for one admission, given the agency's rule
 * and the underlying commission transaction amounts.
 */
export function computeCounselorCut(
  basis: CounselorCommissionBasis,
  value: number,
  agencyCommissionAmount: number,
  tuitionAmount: number
): number {
  switch (basis) {
    case "FIXED":
      return value;
    case "PERCENT_OF_AGENCY_COMMISSION":
      return (value / 100) * agencyCommissionAmount;
    case "PERCENT_OF_TUITION":
      return (value / 100) * tuitionAmount;
    default:
      return 0;
  }
}

export const COUNSELOR_BASIS_LABEL: Record<CounselorCommissionBasis, string> = {
  FIXED: "Flat ₹ per admission",
  PERCENT_OF_AGENCY_COMMISSION: "% of agency commission",
  PERCENT_OF_TUITION: "% of tuition fee",
};

/** Short label with the value baked in, e.g. "₹2,000 / admission" or "20% of agency commission". */
export function describeCounselorRule(basis: CounselorCommissionBasis, value: number): string {
  switch (basis) {
    case "FIXED":
      return `₹${value.toLocaleString("en-IN")} / admission`;
    case "PERCENT_OF_AGENCY_COMMISSION":
      return `${value}% of agency commission`;
    case "PERCENT_OF_TUITION":
      return `${value}% of tuition`;
    default:
      return "—";
  }
}
