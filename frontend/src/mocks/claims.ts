import type {
  InsuranceClaim,
} from "@/features/claims/types/claim";

export const demoClaims: InsuranceClaim[] = [
  {
    id: "70000000-0000-4000-8000-000000000001",
    claimNumber: "DEMO-CL-001",
    payer: "Demo Insurance",
    provider: "Demo Hospital",
    dateOfService: "2026-10-01",
    billedAmount: 1250,
    status: "submitted",
    source: "fixture",
  },
  {
    id: "demo-claim-002",
    claimNumber: "DEMO-CL-002",
    payer: "Demo Insurance",
    provider: "Demo Hospital",
    dateOfService: "2026-10-08",
    billedAmount: 2100,
    status: "paid",
    lastFollowup: "2026-11-28T10:30:00Z",
    source: "fixture",
  },
  {
    id: "demo-claim-003",
    claimNumber: "DEMO-CL-003",
    payer: "Demo Insurance",
    provider: "Demo Hospital",
    dateOfService: "2026-10-12",
    billedAmount: 850,
    status: "denied",
    lastFollowup: "2026-11-29T11:15:00Z",
    source: "fixture",
  },
  {
    id: "demo-claim-004",
    claimNumber: "DEMO-CL-004",
    payer: "Demo Insurance",
    provider: "Demo Hospital",
    dateOfService: "2026-10-15",
    billedAmount: 1650,
    status: "under_review",
    lastFollowup: "2026-11-30T09:45:00Z",
    source: "fixture",
  },
];