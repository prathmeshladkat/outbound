import axios from "axios";

import type { BackendCall } from "./types";

export interface BackendLatencySummary {
  service: string;
  samples: number;
  average_ms: number | null;
  minimum_ms: number | null;
  maximum_ms: number | null;
}

export interface BackendAnalytics {
  scope: string;
  total_calls: number;
  active_calls: number;
  terminal_calls: number;
  completed_calls: number;
  successful_followups: number;
  voicemail_skips: number;
  other_terminal_calls: number;
  followup_success_rate: number | null;
  latency: BackendLatencySummary[];
  recent_calls: BackendCall[];
}

export async function getBackendAnalytics(
  token: string,
  signal?: AbortSignal
): Promise<BackendAnalytics> {
  const response =
    await axios.get<BackendAnalytics>(
      "/dashboard/analytics",
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        timeout: 15000,
        signal,
      }
    );

  return response.data;
}