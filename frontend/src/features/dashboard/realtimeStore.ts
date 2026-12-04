import { create } from "zustand";

export type ConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export interface DashboardNotification {
  type: "call_event";
  call_id: string;
  event_id?: string;
  event_type: string;
}

interface RealtimeState {
  status: ConnectionState;
  reconnectAttempts: number;
  receivedEvents: number;
  lastHeartbeatAt: number | null;
  lastEvent: DashboardNotification | null;

  setStatus: (status: ConnectionState) => void;
  setReconnectAttempts: (count: number) => void;
  markHeartbeat: () => void;
  receiveEvent: (event: DashboardNotification) => void;
  reset: () => void;
}

const initialState = {
  status: "idle" as ConnectionState,
  reconnectAttempts: 0,
  receivedEvents: 0,
  lastHeartbeatAt: null,
  lastEvent: null,
};

export const useRealtimeStore =
  create<RealtimeState>((set) => ({
    ...initialState,

    setStatus: (status) => set({ status }),

    setReconnectAttempts: (count) =>
      set({ reconnectAttempts: count }),

    markHeartbeat: () =>
      set({ lastHeartbeatAt: Date.now() }),

    receiveEvent: (event) =>
      set((state) => ({
        lastEvent: event,
        receivedEvents: state.receivedEvents + 1,
      })),

    reset: () => set(initialState),
  }));