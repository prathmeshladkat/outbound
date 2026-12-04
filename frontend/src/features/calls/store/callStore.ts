import { create } from "zustand";

import {
  terminalStatuses,
  type CallConfig,
  type CallSession,
  type CallStatus,
  type VoiceActivity,
  type TranscriptMessage,
  type CallEvent,
  type LatencyMetric,
  type ClaimResult,
} from "../types/call";

interface CallStore {
  session: CallSession | null;
  activity: VoiceActivity;
  transcripts: TranscriptMessage[];
  interimTranscript: TranscriptMessage | null;
  events: CallEvent[];
  metrics: LatencyMetric[];
  claimResult: ClaimResult | null;

  startCall: (config: CallConfig) => string | null;
  setStatus: (status: CallStatus) => void;
  setActivity: (activity: VoiceActivity) => void;

  addTranscript: (message: TranscriptMessage) => void;
  setInterimTranscript: (
    message: TranscriptMessage | null
  ) => void;

  addEvent: (event: CallEvent) => void;
  addMetric: (metric: LatencyMetric) => void;
  setClaimResult: (result: ClaimResult) => void;

  finishCall: (
    outcome: string,
    status?: CallStatus
  ) => void;

  reset: () => void;
}

const initialState = {
  session: null,
  activity: "idle" as VoiceActivity,
  transcripts: [],
  interimTranscript: null,
  events: [],
  metrics: [],
  claimResult: null,
};

export const useCallStore = create<CallStore>(
  (set, get) => ({
    ...initialState,

    startCall: (config) => {
      const existing = get().session;

      if (
        existing &&
        !terminalStatuses.includes(existing.status)
      ) {
        return null;
      }

      const id = crypto.randomUUID();

      set({
        ...initialState,
        session: {
          id,
          payer: config.payer,
          phoneNumber: config.phoneNumber,
          claimNumber: config.claimNumber,
          scenario: config.scenario,
          status: "initiated",
          startedAt: Date.now(),
        },
      });

      return id;
    },

    setStatus: (status) =>
      set((state) => {
        if (
          !state.session ||
          terminalStatuses.includes(state.session.status)
        ) {
          return state;
        }

        return {
          session: {
            ...state.session,
            status,
          },
        };
      }),

    setActivity: (activity) => set({ activity }),

    addTranscript: (message) =>
      set((state) => {
        if (
          state.transcripts.some(
            (item) => item.id === message.id
          )
        ) {
          return state;
        }

        return {
          transcripts: [...state.transcripts, message],
          interimTranscript: null,
        };
      }),

    setInterimTranscript: (message) =>
      set({ interimTranscript: message }),

    addEvent: (event) =>
      set((state) => {
        if (
          state.events.some(
            (item) => item.id === event.id
          )
        ) {
          return state;
        }

        return {
          events: [...state.events, event],
        };
      }),

    addMetric: (metric) =>
      set((state) => ({
        metrics: [...state.metrics, metric],
      })),

    setClaimResult: (claimResult) =>
      set({ claimResult }),

    finishCall: (
      outcome,
      status = "completed"
    ) =>
      set((state) => {
        if (
          !state.session ||
          terminalStatuses.includes(state.session.status)
        ) {
          return state;
        }

        return {
          session: {
            ...state.session,
            status,
            outcome,
            endedAt: Date.now(),
          },
          activity: "idle",
          interimTranscript: null,
        };
      }),

    reset: () => set({ ...initialState }),
  })
);