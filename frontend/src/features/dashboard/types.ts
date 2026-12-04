export interface BackendCall {
  id: string;
  claim_number: string | null;
  payer_name: string | null;
  direction: string;
  status: string;
  outcome: string | null;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  duration_ms: number | null;
}

export interface BackendFollowup {
  claim_status: string;
  representative_name: string | null;
  reference_number: string | null;
  processing_timeline: string | null;
}

export interface BackendCallDetail extends BackendCall {
  followup: BackendFollowup | null;
}

export interface BackendCallEvent {
  id: string;
  event_type: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface BackendCallPage {
  items: BackendCall[];
  next_offset: number | null;
}

export interface BackendEventPage {
  items: BackendCallEvent[];
  next_after_id: string | null;
}