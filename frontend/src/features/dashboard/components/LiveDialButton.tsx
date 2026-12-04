import { useRef, useState } from "react";

import { useNavigate } from "react-router-dom";

import { useQueryClient } from "@tanstack/react-query";

import {
  PhoneOutgoing,
  LoaderCircle,
  X,
  AlertTriangle,
} from "lucide-react";

import axios from "axios";

import {
  useDashboardStore,
} from "../dashboardStore";

import {
  dialBackendCall,
  dialError,
} from "../dialApi";

const DEMO_CLAIM_ID =
  "70000000-0000-4000-8000-000000000001";

export default function LiveDialButton() {
  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const token = useDashboardStore(
    (s) => s.token
  );

  const authVersion = useDashboardStore(
    (s) => s.authVersion
  );

  const [open, setOpen] = useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [uncertain, setUncertain] =
    useState(false);

  const pendingRef = useRef(false);

  async function startCall() {
    if (
      !token ||
      pendingRef.current ||
      uncertain
    ) {
      return;
    }

    pendingRef.current = true;

    setLoading(true);
    setError(null);

    const requestAuthVersion = authVersion;

    try {
      const result = await dialBackendCall(
        token,
        DEMO_CLAIM_ID
      );

      const current =
        useDashboardStore.getState();

      if (
        current.mode !== "live" ||
        current.authVersion !== requestAuthVersion
      ) {
        return;
      }

      void queryClient.invalidateQueries({
        queryKey: [
          "dashboard",
          authVersion,
        ],
      });

      setOpen(false);

      navigate(
        `/calls/live?call_id=${
          encodeURIComponent(result.call_id)
        }`
      );
    } catch (err) {
      const current =
        useDashboardStore.getState();

      if (
        current.mode !== "live" ||
        current.authVersion !== requestAuthVersion
      ) {
        return;
      }

      const status = axios.isAxiosError(err)
        ? err.response?.status
        : undefined;

      if (
        !status ||
        status === 502 ||
        status >= 500
      ) {
        setUncertain(true);
      }

      setError(dialError(err));

      if (axios.isAxiosError(err)) {
        const callId =
          err.response?.data?.detail?.call_id;

        if (typeof callId === "string") {
          navigate(
            `/calls/live?call_id=${
              encodeURIComponent(callId)
            }`
          );
        }
      }

      void queryClient.invalidateQueries({
        queryKey: [
          "dashboard",
          authVersion,
        ],
      });
    } finally {
      pendingRef.current = false;

      setLoading(false);
    }
  }

  return (
    <>
      <button
        disabled={!token || loading}
        onClick={() => {
          if (!uncertain) {
            setError(null);
          }

          setOpen(true);
        }}
        className="flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
      >
        <PhoneOutgoing size={15} />

        New live call
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Start outbound call"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div className="rounded-xl bg-orange-50 p-3">
                <PhoneOutgoing
                  size={23}
                  className="text-orange-600"
                />
              </div>

              <button
                disabled={loading}
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 disabled:opacity-40"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            <h2 className="mt-5 text-xl font-semibold">
              Start outbound call
            </h2>

            <p className="mt-2 text-xs leading-relaxed text-neutral-500">
              The voice agent will contact the
              configured demo insurance destination.
            </p>

            <div className="mt-5 space-y-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
              <div>
                <p className="text-[10px] text-neutral-500">
                  Insurance claim
                </p>

                <p className="mt-1 text-sm font-semibold">
                  DEMO-CL-001
                </p>
              </div>

              <div>
                <p className="text-[10px] text-neutral-500">
                  Payer
                </p>

                <p className="mt-1 text-sm font-semibold">
                  Demo Insurance
                </p>
              </div>

              <div>
                <p className="text-[10px] text-neutral-500">
                  Destination
                </p>

                <p className="mt-1 text-xs font-medium">
                  Backend-approved test number
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <AlertTriangle
                size={16}
                className="shrink-0 text-amber-600"
              />

              <p className="text-[11px] leading-relaxed text-amber-800">
                This initiates a real telephone call
                and may consume Exotel credits.
              </p>
            </div>

            {error && (
              <p className="mt-4 rounded-lg bg-red-50 p-3 text-xs leading-relaxed text-red-700">
                {error}
              </p>
            )}

            <div className="mt-6 flex gap-3">
              <button
                disabled={loading}
                onClick={() => setOpen(false)}
                className="flex-1 rounded-lg border border-neutral-200 px-4 py-3 text-xs font-medium disabled:opacity-40"
              >
                Cancel
              </button>

              <button
                disabled={
                  loading ||
                  !token ||
                  uncertain
                }
                onClick={() => void startCall()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 py-3 text-xs font-semibold text-white disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <LoaderCircle
                      size={15}
                      className="animate-spin"
                    />

                    Initiating...
                  </>
                ) : (
                  <>
                    <PhoneOutgoing size={15} />

                    Start call
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}