export type ClaimStatus =
  | "submitted"
  | "under_review"
  | "pending"
  | "approved"
  | "paid"
  | "denied"
  | "rejected"
  | "not_found"
  | "unknown";

export interface InsuranceClaim {
  id: string;
  claimNumber: string;
  payer: string;
  provider: string;
  dateOfService: string;
  billedAmount: number;
  status: ClaimStatus;
  lastFollowup?: string;
  representative?: string;
  referenceNumber?: string;
  processingTimeline?: string;
  confirmed?: boolean;
  source: "fixture" | "simulation";
}

export const claimStatusLabels: Record<
  ClaimStatus,
  string
> = {
  submitted: "Submitted",
  under_review: "Under review",
  pending: "Pending",
  approved: "Approved",
  paid: "Paid",
  denied: "Denied",
  rejected: "Rejected",
  not_found: "Not found",
  unknown: "Unknown",
};