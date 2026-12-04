import axios from "axios";

import type {
  BackendCallPage,
  BackendCallDetail,
  BackendEventPage,
} from "./types";

const client = axios.create({
  baseURL: "/dashboard",
  timeout: 15000,
});

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function getBackendCalls(
  token: string,
  offset = 0,
  status = "",
  signal?: AbortSignal
) {
  const response =
    await client.get<BackendCallPage>("/calls", {
      headers: authHeaders(token),
      params: {
        limit: 25,
        offset,
        status: status || undefined,
      },
      signal,
    });

  return response.data;
}

export async function getBackendCall(
  token: string,
  callId: string,
  signal?: AbortSignal
) {
  const response =
    await client.get<BackendCallDetail>(
      `/calls/${encodeURIComponent(callId)}`,
      {
        headers: authHeaders(token),
        signal,
      }
    );

  return response.data;
}

export async function getBackendEvents(
  token: string,
  callId: string,
  afterId = "0",
  signal?: AbortSignal
) {
  const response =
    await client.get<BackendEventPage>(
      `/calls/${encodeURIComponent(callId)}/events`,
      {
        headers: authHeaders(token),
        params: {
          after_id: afterId,
          limit: 100,
        },
        signal,
      }
    );

  return response.data;
}

export function dashboardError(error: unknown) {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) {
      return "Invalid dashboard token.";
    }

    if (error.response?.status === 503) {
      return "Dashboard access is disabled.";
    }

    if (error.response?.status === 404) {
      return "Requested call was not found.";
    }

    if (!error.response) {
      return "Cannot connect to the backend.";
    }

    return `Backend request failed (${error.response.status}).`;
  }

  return "An unexpected error occurred.";
}