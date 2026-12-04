import axios from "axios";

import type {
  BackendClaimPage,
  BackendClaimDetail,
  BackendFollowupPage,
} from "./claimTypes";

const client = axios.create({
  baseURL: "/dashboard",
  timeout: 15000,
});

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function getBackendClaims(
  token: string,
  offset = 0,
  status = "",
  search = "",
  signal?: AbortSignal
) {
  const response = await client.get<BackendClaimPage>(
    "/claims",
    {
      headers: authHeaders(token),
      params: {
        limit: 25,
        offset,
        status: status || undefined,
        search: search.trim() || undefined,
      },
      signal,
    }
  );

  return response.data;
}

export async function getBackendClaim(
  token: string,
  claimId: string,
  signal?: AbortSignal
) {
  const response = await client.get<BackendClaimDetail>(
    `/claims/${encodeURIComponent(claimId)}`,
    {
      headers: authHeaders(token),
      signal,
    }
  );

  return response.data;
}

export async function getBackendFollowups(
  token: string,
  claimId: string,
  offset = 0,
  signal?: AbortSignal
) {
  const response = await client.get<BackendFollowupPage>(
    `/claims/${encodeURIComponent(claimId)}/followups`,
    {
      headers: authHeaders(token),
      params: {
        limit: 25,
        offset,
      },
      signal,
    }
  );

  return response.data;
}