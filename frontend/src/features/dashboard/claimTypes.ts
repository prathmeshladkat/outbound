export interface BackendClaim {
  id: string;
  claim_number: string;
  payer_name: string;
  provider_name: string;
  date_of_service: string;
  billed_amount: string;
  stored_status: string;
  status: string;
  updated_at: string;
}

export interface BackendClaimFollowup {
  id: string;
  call_id: string;
  claim_status: string;
  representative_name: string | null;
  reference_number: string | null;
  processing_timeline: string | null;
  created_at: string;
  call_status: string;
  call_outcome: string | null;
}

export interface BackendClaimDetail extends BackendClaim {
  latest_followup: BackendClaimFollowup | null;
}

export interface BackendClaimPage {
  items: BackendClaim[];
  next_offset: number | null;
}

export interface BackendFollowupPage {
  items: BackendClaimFollowup[];
  next_offset: number | null;
}