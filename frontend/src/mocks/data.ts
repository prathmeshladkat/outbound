export const overviewMetrics = {
  totalCalls: 128,
  completedCalls: 119,
  successRate: 92.97,
  averageDuration: "2m 14s",
};

export const callActivity = [
  { day: "Mon", completed: 12, unsuccessful: 2 },
  { day: "Tue", completed: 18, unsuccessful: 3 },
  { day: "Wed", completed: 15, unsuccessful: 1 },
  { day: "Thu", completed: 24, unsuccessful: 0 },
  { day: "Fri", completed: 20, unsuccessful: 2 },
  { day: "Sat", completed: 17, unsuccessful: 1 },
  { day: "Sun", completed: 13, unsuccessful: 0 },
];

export const recentCalls = [
  {
    id: "CALL-0081",
    payer: "Demo Insurance",
    claim: "DEMO-CL-001",
    status: "completed",
    outcome: "Follow-up saved",
    duration: "02:14",
    time: "Today, 10:24 AM",
  },
  {
    id: "CALL-0080",
    payer: "Demo Insurance",
    claim: "DEMO-CL-002",
    status: "voicemail",
    outcome: "Voicemail skipped",
    duration: "00:12",
    time: "Today, 10:12 AM",
  },
  {
    id: "CALL-0079",
    payer: "Demo Insurance",
    claim: "DEMO-CL-003",
    status: "completed",
    outcome: "Follow-up saved",
    duration: "03:42",
    time: "Today, 09:48 AM",
  },
  {
    id: "CALL-0078",
    payer: "Demo Insurance",
    claim: "DEMO-CL-004",
    status: "disconnected",
    outcome: "Remote hangup",
    duration: "01:06",
    time: "Today, 09:31 AM",
  },
  {
    id: "CALL-0077",
    payer: "Demo Insurance",
    claim: "DEMO-CL-005",
    status: "completed",
    outcome: "Follow-up saved",
    duration: "02:38",
    time: "Today, 09:15 AM",
  },
];

export const pipelineMetrics = [
  {
    name: "Speech recognition",
    provider: "Deepgram Nova-3",
    abbreviation: "STT",
    latency: 812,
  },
  {
    name: "Language model",
    provider: "Google Gemini",
    abbreviation: "LLM",
    latency: 906,
  },
  {
    name: "Speech synthesis",
    provider: "Deepgram",
    abbreviation: "TTS",
    latency: 289,
  },
];

export const agentCapabilities = [
  { name: "Nested IVR navigation", enabled: true },
  { name: "DTMF signaling", enabled: true },
  { name: "Hybrid voice activity detection", enabled: true },
  { name: "Real-time barge-in", enabled: true },
  { name: "Hold detection & recovery", enabled: true },
  { name: "Voicemail detection", enabled: true },
  { name: "Structured tool calling", enabled: true },
  { name: "Automatic call termination", enabled: true },
];