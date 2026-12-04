export type CallStatus =
  | "initiated"
  | "ringing"
  | "answered"
  | "ivr_detected"
  | "ivr_navigation"
  | "hold"
  | "human_connected"
  | "voicemail"
  | "completed"
  | "failed"
  | "busy"
  | "disconnected";

export type VoiceActivity =
  | "idle"
  | "listening"
  | "agent_speaking"
  | "recipient_speaking"
  | "processing"
  | "interrupted";

export type TranscriptRole =
  | "assistant"
  | "remote";

export type SimulationScenario =
  | "normal"
  | "nested_ivr"
  | "voicemail"
  | "advanced";

export interface CallConfig {
  payer: string;
  phoneNumber: string;
  claimNumber: string;
  scenario: SimulationScenario;
}

export interface CallSession {
  id: string;
  payer: string;
  phoneNumber: string;
  claimNumber: string;
  status: CallStatus;
  startedAt: number;
  endedAt?: number;
  outcome?: string;
  scenario: SimulationScenario;
}

export interface TranscriptMessage {
  id: string;
  role: TranscriptRole;
  text: string;
  timestamp: number;
  isFinal: boolean;
  interrupted?: boolean;
}

export type EventCategory =
  | "call"
  | "ivr"
  | "hold"
  | "human"
  | "voice"
  | "tool"
  | "system";

export interface CallEvent {
  id: string;
  type: string;
  label: string;
  description?: string;
  timestamp: number;
  category: EventCategory;
  payload?: Record<string, unknown>;
}

export interface LatencyMetric {
  service: "stt" | "llm" | "tts";
  value: number;
  timestamp: number;
}

export interface ClaimResult {
  status: string;
  representative: string;
  referenceNumber: string;
  processingTimeline: string;
  confirmed: boolean;
}

export const terminalStatuses: CallStatus[] = [
  "completed",
  "failed",
  "busy",
  "disconnected",
];