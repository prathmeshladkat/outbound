import axios from "axios";

export interface DialResponse {
  call_id: string;
  provider_call_id: string;
  status: string;
}

export async function dialBackendCall(
  token: string,
  claimId: string
): Promise<DialResponse> {
  const response = await axios.post<DialResponse>(
    "/dashboard/calls/dial",
    {
      claim_id: claimId,
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      timeout: 60000,
    }
  );

  return response.data;
}

export function dialError(error: unknown) {
  if (!axios.isAxiosError(error)) {
    return "Unexpected error. Check call history before retrying.";
  }

  const status = error.response?.status;
  const detail = error.response?.data?.detail;

  if (!error.response) {
    return (
      "Dial result uncertain. Check call history " +
      "before attempting another call."
    );
  }

  if (typeof detail === "string") {
    return detail;
  }

  if (
    detail &&
    typeof detail.message === "string"
  ) {
    return detail.message;
  }

  return `Dial request failed (${status}).`;
}