import axios from "axios";

import type { BackendCall } from "./types";

export interface ActiveCallsResponse {
  items: BackendCall[];
  has_more: boolean;
}

export async function getActiveCalls(
  token: string,
  signal?: AbortSignal
) {
  const response =
    await axios.get<ActiveCallsResponse>(
      "/dashboard/active-calls",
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

export const terminalCallStatuses = new Set([
  "completed",
  "failed",
  "busy",
  "disconnected",
]);

export function isTerminalCall(status: string) {
  return terminalCallStatuses.has(status);
}