import { create } from "zustand";
import { persist } from "zustand/middleware";

import { useCallStore } from "./callStore";

import {
  terminalStatuses,
  type CallSession,
  type TranscriptMessage,
  type CallEvent,
  type LatencyMetric,
  type ClaimResult,
} from "../types/call";

export interface HistoricalCall {
  session: CallSession;
  transcripts: TranscriptMessage[];
  events: CallEvent[];
  metrics: LatencyMetric[];
  claimResult: ClaimResult | null;
}

interface HistoryStore {
  records: HistoricalCall[];

  latestSuccessfulClaims: Record<
    string,
    HistoricalCall
  >;

  archiveCall: (record: HistoricalCall) => void;
  clearHistory: () => void;
}

const MAX_HISTORY_RECORDS = 100;

export const useHistoryStore = create<HistoryStore>()(
  persist(
    (set) => ({
      records: [],
      latestSuccessfulClaims: {},

      archiveCall: (record) =>
        set((state) => {
          if (
            state.records.some(
              (item) =>
                item.session.id === record.session.id
            )
          ) {
            return state;
          }

          const records = [
            record,
            ...state.records,
          ]
            .sort(
              (a, b) =>
                (b.session.endedAt ?? 0) -
                (a.session.endedAt ?? 0)
            )
            .slice(0, MAX_HISTORY_RECORDS);

          const successful =
            record.session.status === "completed" &&
            record.session.outcome ===
              "claim_followup_completed" &&
            record.claimResult?.confirmed === true;

          const previous =
            state.latestSuccessfulClaims[
              record.session.claimNumber
            ];

          const isNewer =
            !previous ||
            (record.session.endedAt ?? 0) >=
              (previous.session.endedAt ?? 0);

          return {
            records,

            latestSuccessfulClaims:
              successful && isNewer
                ? {
                    ...state.latestSuccessfulClaims,
                    [record.session.claimNumber]:
                      record,
                  }
                : state.latestSuccessfulClaims,
          };
        }),

      clearHistory: () =>
        set({
          records: [],
          latestSuccessfulClaims: {},
        }),
    }),
    {
      name: "relay-simulation-history-v1",
      version: 1,
    }
  )
);

function archiveCurrentSession(
  state: ReturnType<typeof useCallStore.getState>
) {
  const session = state.session;

  if (
    !session ||
    !session.endedAt ||
    !terminalStatuses.includes(session.status)
  ) {
    return;
  }

  const snapshot: HistoricalCall = {
    session,
    transcripts: state.transcripts,
    events: state.events,
    metrics: state.metrics,
    claimResult: state.claimResult,
  };

  useHistoryStore
    .getState()
    .archiveCall(structuredClone(snapshot));
}

// Capture an already-completed session if present.
archiveCurrentSession(useCallStore.getState());

// Capture future terminal transitions.
const unsubscribe = useCallStore.subscribe(
  (state, previous) => {
    if (
      state.session?.endedAt &&
      (
        state.session.id !== previous.session?.id ||
        state.session.endedAt !==
          previous.session?.endedAt
      )
    ) {
      archiveCurrentSession(state);
    }
  }
);

// Prevent duplicate subscriptions during Vite HMR.
if (import.meta.hot) {
  import.meta.hot.dispose(unsubscribe);
}