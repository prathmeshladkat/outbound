
import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  useQuery,
  useInfiniteQuery,
} from "@tanstack/react-query";

import {
  Database,
  RefreshCw,
  ChevronRight,
  X,
} from "lucide-react";

import StatusBadge from "@/components/shared/StatusBadge";

import { useDashboardStore } from
  "@/features/dashboard/dashboardStore";

import {
  getBackendCalls,
  getBackendCall,
  getBackendEvents,
  dashboardError,
} from "@/features/dashboard/api";

import {
  formatDuration,
  formatLabel,
} from "@/features/calls/utils/historyAnalytics";

type Tab = "transcript" | "events" | "outcome" | "latency";

function JsonBlock({ value }: { value: unknown }) {
  return (
    <pre className="max-h-80 overflow-auto rounded-lg bg-[#171717] p-4 font-mono text-[11px] leading-relaxed text-neutral-300">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function CallInspector({
  callId,
  onClose,
}: {
  callId: string;
  onClose: () => void;
}) {
  const token = useDashboardStore((s) => s.token);
  const authVersion = useDashboardStore((s) => s.authVersion);

  const [tab, setTab] = useState<Tab>("transcript");

  const detail = useQuery({
    queryKey: ["dashboard", authVersion, "call", callId],

    queryFn: ({ signal }) =>
      getBackendCall(token!, callId, signal),

    enabled: !!token,
    retry: false,
  });

  const events = useInfiniteQuery({
    queryKey: ["dashboard", authVersion, "events", callId],

    initialPageParam: "0",

    queryFn: ({ pageParam, signal }) =>
      getBackendEvents(token!, callId, pageParam, signal),

    getNextPageParam: (page) =>
      page.next_after_id ?? undefined,

    enabled: !!token,
    retry: false,
  });

  const call = detail.data;

  const allEvents =
    events.data?.pages.flatMap((page) => page.items) ?? [];

  const transcripts = allEvents.filter(
    (event) => event.event_type === "transcript.final"
  );

  const metrics = allEvents.filter(
    (event) => event.event_type === "metric.observed"
  );

  const ttfbMetrics = metrics.filter(
    (event) =>
      event.payload.kind === "TTFBMetricsData" &&
      typeof event.payload.seconds === "number"
  );

  const latency = [
    { label: "STT", processor: "DeepgramSTTService" },
    { label: "LLM", processor: "GoogleLLMService" },
    { label: "TTS", processor: "DeepgramTTSService" },
  ].map((service) => {
    const samples = ttfbMetrics.filter((event) =>
      String(event.payload.processor).startsWith(
        service.processor
      )
    );

    const average = samples.length
      ? Math.round(
          samples.reduce(
            (sum, event) =>
              sum + Number(event.payload.seconds) * 1000,
            0
          ) / samples.length
        )
      : null;

    return {
      label: service.label,
      samples: samples.length,
      average,
    };
  });

  return (
    <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="bg-[#111111] p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-widest text-orange-400">
              BACKEND SESSION
            </p>

            <h2 className="mt-2 text-lg font-semibold">
              {call
                ? formatLabel(call.outcome ?? call.status)
                : "Call details"}
            </h2>

            <p className="mt-2 break-all font-mono text-[10px] text-neutral-400">
              {callId}
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close inspector"
            className="rounded-md p-2 hover:bg-white/10"
          >
            <X size={18} />
          </button>
        </div>

        {call && (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: "Claim",
                value: call.claim_number ?? "—",
              },
              {
                label: "Duration",
                value:
                  call.duration_ms === null
                    ? "—"
                    : formatDuration(call.duration_ms),
              },
              {
                label: "Loaded events",
                value: allEvents.length,
              },
              {
                label: "Loaded transcript turns",
                value: transcripts.length,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-white/10 bg-white/5 p-3"
              >
                <p className="text-[10px] text-neutral-400">
                  {item.label}
                </p>

                <p className="mt-2 font-mono text-sm font-semibold">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex overflow-x-auto border-b border-neutral-200 px-3">
        {(
          ["transcript", "events", "outcome", "latency"] as const
        ).map((item) => (
          <button
            key={item}
            onClick={() => setTab(item)}
            className={`border-b-2 px-4 py-3 text-xs font-medium ${
              tab === item
                ? "border-orange-500 text-orange-600"
                : "border-transparent text-neutral-500"
            }`}
          >
            {formatLabel(item)}
          </button>
        ))}
      </div>

      <div className="max-h-[560px] space-y-4 overflow-y-auto p-5">
        {detail.isPending && (
          <p className="text-xs text-neutral-500">
            Loading call details...
          </p>
        )}

        {detail.isError && (
          <p className="text-xs text-red-600">
            {dashboardError(detail.error)}
          </p>
        )}

        {events.isPending && (
          <p className="text-xs text-neutral-500">
            Loading execution events...
          </p>
        )}

        {events.isError && (
          <p className="text-xs text-red-600">
            {dashboardError(events.error)}
          </p>
        )}

        {tab === "transcript" && (
          <>
            {!transcripts.length && events.isSuccess && (
              <p className="py-8 text-center text-xs text-neutral-500">
                No final transcripts in loaded events.
              </p>
            )}

            {transcripts.map((event) => (
              <div
                key={event.id}
                className={`rounded-xl p-4 ${
                  event.payload.role === "assistant"
                    ? "bg-orange-50"
                    : "bg-neutral-100"
                }`}
              >
                <div className="flex justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {event.payload.role === "assistant"
                      ? "Voice agent"
                      : event.payload.role === "remote"
                        ? "Remote party"
                        : "Unknown speaker"}
                  </span>

                  <span className="text-[10px] text-neutral-500">
                    {new Date(
                      event.created_at
                    ).toLocaleTimeString()}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed">
                  {String(event.payload.text ?? "")}
                </p>
              </div>
            ))}
          </>
        )}

        {tab === "events" && (
          <>
            {allEvents.map((event) => (
              <details
                key={event.id}
                className="rounded-lg border border-neutral-200 p-3"
              >
                <summary className="cursor-pointer text-xs font-medium">
                  {event.event_type}

                  <span className="ml-3 text-[10px] text-neutral-400">
                    {new Date(
                      event.created_at
                    ).toLocaleTimeString()}
                  </span>
                </summary>

                <div className="mt-3">
                  <JsonBlock value={event.payload} />
                </div>
              </details>
            ))}
          </>
        )}

        {tab === "outcome" && call && (
          <>
            <div className="rounded-lg bg-neutral-50 p-4">
              <p className="text-xs text-neutral-500">
                Call outcome
              </p>

              <p className="mt-2 text-sm font-semibold">
                {formatLabel(call.outcome ?? "unknown")}
              </p>
            </div>

            {call.followup ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(call.followup).map(
                  ([key, value]) => (
                    <div
                      key={key}
                      className="rounded-lg border border-neutral-200 p-4"
                    >
                      <p className="text-[11px] text-neutral-500">
                        {formatLabel(key)}
                      </p>

                      <p className="mt-2 text-sm font-medium">
                        {value ?? "—"}
                      </p>
                    </div>
                  )
                )}
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-neutral-500">
                No saved claim follow-up.
              </p>
            )}
          </>
        )}

        {tab === "latency" && (
          <>
            <p className="text-xs text-neutral-500">
              Average time to first byte from loaded
              backend events. Processing metrics are
              excluded from these averages.
            </p>

            {latency.map((service) => (
              <div
                key={service.label}
                className="rounded-lg border border-neutral-200 p-4"
              >
                <div className="flex justify-between">
                  <span className="text-xs font-semibold">
                    {service.label}
                  </span>

                  <span className="font-mono text-sm">
                    {service.average === null
                      ? "—"
                      : `${service.average} ms`}
                  </span>
                </div>

                <p className="mt-2 text-[10px] text-neutral-500">
                  {service.samples} TTFB samples
                </p>

                <div className="mt-3 h-2 overflow-hidden rounded-full bg-neutral-100">
                  <div
                    className="h-full rounded-full bg-orange-500"
                    style={{
                      width: `${Math.min(
                        ((service.average ?? 0) / 1500) * 100,
                        100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </>
        )}

        {events.hasNextPage && (
          <button
            disabled={events.isFetchingNextPage}
            onClick={() => void events.fetchNextPage()}
            className="w-full rounded-lg border border-neutral-200 py-3 text-xs font-medium"
          >
            {events.isFetchingNextPage
              ? "Loading..."
              : "Load more events"}
          </button>
        )}
      </div>

      <div className="border-t border-neutral-100 p-4 text-[10px] text-neutral-500">
        Read-only PostgreSQL records.
        {events.hasNextPage
          ? " More events are available."
          : " No additional events in the fetched snapshot."}
      </div>
    </section>
  );
}

export default function LiveCallHistory() {
  const token = useDashboardStore((s) => s.token);
  const authVersion = useDashboardStore((s) => s.authVersion);

  const [offset, setOffset] = useState(0);
  const [status, setStatus] = useState("");
  const [searchParams, setSearchParams] =
  useSearchParams();

const linkedCallId = searchParams.get("call_id");

const [selectedId, setSelectedId] =
  useState<string | null>(linkedCallId);

useEffect(() => {
  if (linkedCallId) {
    setSelectedId(linkedCallId);

    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete("call_id");
        return next;
      },
      { replace: true }
    );
  }
}, [linkedCallId, setSearchParams]);

  const query = useQuery({
    queryKey: ["dashboard", authVersion, "calls", offset, status],

    queryFn: ({ signal }) =>
      getBackendCalls(token!, offset, status, signal),

    enabled: !!token,
    retry: false,
  });

  const records = query.data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-widest text-orange-600">
            VOICE OPERATIONS
          </p>

          <h1 className="mt-2 text-[28px] font-bold tracking-tight">
            Call history
          </h1>

          <p className="mt-1 text-xs text-neutral-500">
            Inspect actual backend call records.
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedId(null);
            void query.refetch();
          }}
          disabled={query.isFetching}
          className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-xs font-medium"
        >
          <RefreshCw
            size={14}
            className={query.isFetching ? "animate-spin" : ""}
          />

          Refresh
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-4 text-xs text-neutral-600">
        <Database size={16} className="text-orange-500" />

        Backend records · PostgreSQL · Read-only access
      </div>

      <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="text-sm font-semibold">
              Recorded calls
            </h2>

            <p className="mt-1 text-[11px] text-neutral-500">
              Page {Math.floor(offset / 25) + 1}
            </p>
          </div>

          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setOffset(0);
              setSelectedId(null);
            }}
            className="rounded-lg border border-neutral-200 px-3 py-2 text-xs"
          >
            <option value="">All statuses</option>

            {[
              "initiated",
              "ringing",
              "answered",
              "ivr_detected",
              "ivr_navigation",
              "hold",
              "human_connected",
              "voicemail",
              "completed",
              "failed",
              "busy",
              "disconnected",
            ].map((item) => (
              <option key={item} value={item}>
                {formatLabel(item)}
              </option>
            ))}
          </select>
        </div>

        {query.isPending && (
          <p className="p-10 text-center text-xs text-neutral-500">
            Loading backend calls...
          </p>
        )}

        {query.isError && (
          <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            {dashboardError(query.error)}

            <button
              onClick={() => void query.refetch()}
              className="ml-3 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {query.isSuccess && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left">
              <thead className="bg-neutral-50 text-[10px] uppercase text-neutral-500">
                <tr>
                  {[
                    "Call / Claim",
                    "Direction",
                    "Status",
                    "Outcome",
                    "Duration",
                    "Created",
                    "",
                  ].map((label, index) => (
                    <th key={index} className="px-4 py-3">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {records.map((call) => (
                  <tr
                    key={call.id}
                    className={`border-t border-neutral-100 ${
                      selectedId === call.id
                        ? "bg-orange-50"
                        : "hover:bg-neutral-50"
                    }`}
                  >
                    <td className="px-4 py-4">
                      <button
                        onClick={() => setSelectedId(call.id)}
                        className="text-left"
                      >
                        <p className="text-xs font-semibold">
                          {call.claim_number ?? "Unlinked call"}
                        </p>

                        <p className="mt-1 font-mono text-[10px] text-neutral-500">
                          {call.id.slice(0, 8)}
                        </p>
                      </button>
                    </td>

                    <td className="px-4 py-4 text-xs">
                      {formatLabel(call.direction)}
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={call.status} />
                    </td>

                    <td className="px-4 py-4 text-xs">
                      {call.outcome
                        ? formatLabel(call.outcome)
                        : "—"}
                    </td>

                    <td className="px-4 py-4 font-mono text-xs">
                      {call.duration_ms === null
                        ? "—"
                        : formatDuration(call.duration_ms)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-[11px] text-neutral-500">
                      {new Date(
                        call.created_at
                      ).toLocaleString()}
                    </td>

                    <td className="px-4 py-4">
                      <button
                        onClick={() => setSelectedId(call.id)}
                        aria-label="Inspect call"
                        className="rounded-md p-2 hover:bg-orange-100"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!records.length && (
              <p className="py-12 text-center text-xs text-neutral-500">
                No matching backend calls.
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-neutral-100 p-4">
          <button
            disabled={offset === 0 || query.isFetching}
            onClick={() => {
              setSelectedId(null);
              setOffset((value) => Math.max(0, value - 25));
            }}
            className="rounded-lg border border-neutral-200 px-4 py-2 text-xs disabled:opacity-40"
          >
            Previous
          </button>

          <button
            disabled={
              query.data?.next_offset == null ||
              query.isFetching
            }
            onClick={() => {
              const next = query.data?.next_offset;

              if (next != null) {
                setSelectedId(null);
                setOffset(next);
              }
            }}
            className="rounded-lg border border-neutral-200 px-4 py-2 text-xs disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </section>

      {selectedId && (
        <CallInspector
          key={selectedId}
          callId={selectedId}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}