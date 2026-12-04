import { create } from "zustand";

export type DashboardMode = "simulation" | "live";

interface DashboardState {
  mode: DashboardMode;
  token: string | null;
  authVersion: number;

  connect: (token: string) => void;
  disconnect: () => void;
}

export const useDashboardStore =
  create<DashboardState>((set) => ({
    mode: "simulation",
    token: null,
    authVersion: 0,

    connect: (token) =>
      set((state) => ({
        mode: "live",
        token,
        authVersion: state.authVersion + 1,
      })),

    disconnect: () =>
      set((state) => ({
        mode: "simulation",
        token: null,
        authVersion: state.authVersion + 1,
      })),
  }));