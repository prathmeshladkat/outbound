import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useDashboardStore } from "./dashboardStore";
import { getBackendCalls, dashboardError } from "./api";

import { useCallStore } from
  "@/features/calls/store/callStore";

import { terminalStatuses } from
  "@/features/calls/types/call";

export default function ModeSelector() {
  const mode = useDashboardStore((s) => s.mode);
  const connect = useDashboardStore((s) => s.connect);
  const disconnect = useDashboardStore((s) => s.disconnect);

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function simulationActive() {
    const session = useCallStore.getState().session;

    return !!session &&
      !terminalStatuses.includes(session.status);
  }

  async function login() {
    if (!token.trim() || loading) return;

    if (simulationActive()) {
      setError("Finish the active simulation first.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await getBackendCalls(token.trim());

      if (simulationActive()) {
        setError("Finish the active simulation first.");
        return;
      }

      queryClient.removeQueries({
        queryKey: ["dashboard"],
      });

      connect(token.trim());

      setToken("");
      setOpen(false);

      navigate("/calls/history");

      toast.success("Connected to backend");
    } catch (error) {
      setError(dashboardError(error));
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    disconnect();

    await queryClient.cancelQueries({
      queryKey: ["dashboard"],
    });

    queryClient.removeQueries({
      queryKey: ["dashboard"],
    });

    setToken("");
    setError("");
    setOpen(false);
  }

  return (
    <>
      <div className="flex rounded-lg border border-neutral-200 bg-neutral-50 p-1">
        <button
          onClick={() => void logout()}
          className={`rounded-md px-3 py-2 text-xs font-medium ${
            mode === "simulation"
              ? "bg-white shadow-sm"
              : "text-neutral-500"
          }`}
        >
          Simulation
        </button>

        <button
          onClick={() => {
            if (mode === "live") return;

            if (simulationActive()) {
              toast.error("Finish the active simulation first");
              return;
            }

            setError("");
            setOpen(true);
          }}
          className={`rounded-md px-3 py-2 text-xs font-medium ${
            mode === "live"
              ? "bg-[#111111] text-white"
              : "text-neutral-500"
          }`}
        >
          Live
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void login();
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <p className="text-[10px] font-semibold tracking-widest text-orange-600">
              BACKEND CONNECTION
            </p>

            <h2 className="mt-2 text-xl font-semibold">
              Connect to live workspace
            </h2>

            <p className="mt-3 text-xs leading-relaxed text-neutral-500">
              Enter your dashboard access token.
              The token will be retained in memory
              only for this browser session.
            </p>

            <label
              htmlFor="dashboard-token"
              className="mt-5 block text-xs font-medium"
            >
              Dashboard access token
            </label>

            <input
              id="dashboard-token"
              type="password"
              autoComplete="off"
              autoFocus
              value={token}
              onChange={(event) =>
                setToken(event.target.value)
              }
              className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-orange-500"
              placeholder="Enter token"
            />

            {error && (
              <p className="mt-3 text-xs text-red-600">
                {error}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setOpen(false);
                  setToken("");
                  setError("");
                }}
                className="flex-1 rounded-lg border border-neutral-200 py-3 text-xs font-medium"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={loading || !token.trim()}
                className="flex-1 rounded-lg bg-[#111111] py-3 text-xs font-semibold text-white disabled:opacity-50"
              >
                {loading ? "Connecting..." : "Connect"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}