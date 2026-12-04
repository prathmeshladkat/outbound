import {
  useEffect,
  useState,
  useRef,
} from "react";
import { useNavigate } from "react-router-dom";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  Activity,
  Database,
  Phone,
  RefreshCw,
  Radio,
  MessageSquare,
  Terminal,
  Clock3,
  X,
} from "lucide-react";

import StatusBadge from
  "@/components/shared/StatusBadge";

import { useDashboardStore } from
  "@/features/dashboard/dashboardStore";

import { useRealtimeStore } from
  "@/features/dashboard/realtimeStore";

import {
  getActiveCalls,
  isTerminalCall,
} from "@/features/dashboard/monitorApi";

import LiveLatencyPanel from
  "@/features/dashboard/components/LiveLatencyPanel";

import LiveEngineeringPanel from
  "@/features/dashboard/components/LiveEngineeringPanel";

import LiveOutcomePanel from
  "@/features/dashboard/components/LiveOutcomePanel";

import { useLiveCallEvents } from
  "@/features/dashboard/useLiveCallEvents";

import {
  getBackendCall,
  dashboardError,
} from "@/features/dashboard/api";

import {
  formatDuration,
  formatLabel,
} from "@/features/calls/utils/historyAnalytics";

import type {
  BackendCallEvent,
} from "@/features/dashboard/types";

function useClock() {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = window.setInterval(
      () => setNow(Date.now()),
      1000
    );

    return () => window.clearInterval(interval);
  }, []);

  return now;
}

function eventTime(
  event: BackendCallEvent,
  createdAt?: string
) {
  if (!createdAt) {
    return new Date(
      event.created_at
    ).toLocaleTimeString();
  }

  return formatDuration(
    new Date(event.created_at).getTime() -
      new Date(createdAt).getTime()
  );
}

function SessionMonitor({
  callId,
  onClose,
}: {
  callId: string;
  onClose: () => void;
}) {
  const token = useDashboardStore((s) => s.token);

  const authVersion = useDashboardStore(
    (s) => s.authVersion
  );

  const connection = useRealtimeStore(
    (s) => s.status
  );

  const now = useClock();

  const eventStream =
    useLiveCallEvents(callId);

  const [eventFilter, setEventFilter] =
    useState("all");

  const transcriptContainerRef =
    useRef<HTMLDivElement>(null);

  const traceContainerRef =
    useRef<HTMLDivElement>(null);

  const [followTranscript, setFollowTranscript] =
    useState(true);

  const [followTrace, setFollowTrace] =
    useState(true);

  const detail = useQuery({
    queryKey: [
      "dashboard",
      authVersion,
      "call",
      callId,
    ],

    queryFn: ({ signal }) =>
      getBackendCall(
        token!,
        callId,
        signal
      ),

    enabled: !!token,
    retry: false,
    refetchInterval: 5000,
  });

  const call = detail.data;

  const transcripts =
    eventStream.events.filter(
      (event) =>
        event.event_type === "transcript.final"
    );

  const visibleEvents =
    eventStream.events.filter((event) => {
      if (eventFilter === "all") {
        return true;
      }

      if (eventFilter === "state") {
        return (
          event.event_type === "state_transition" ||
          event.event_type.startsWith("call.") ||
          event.event_type === "call_created"
        );
      }

      if (eventFilter === "engineering") {
  return (
    event.event_type.startsWith("ivr.") ||
    event.event_type.startsWith("dtmf.") ||
    event.event_type.startsWith("hold.") ||
    event.event_type.startsWith("human.") ||
    event.event_type.startsWith("answer.") ||
    event.event_type.startsWith("voicemail.") ||
    event.event_type.startsWith("interruption.") ||
    event.event_type.startsWith("audio.clear.") ||
    event.event_type.startsWith("tool.")
  );
}

      if (eventFilter === "metrics") {
        return event.event_type === "metric.observed";
      }

      return true;
    });

  useEffect(() => {
    if (!followTranscript) {
      return;
    }

    const container =
      transcriptContainerRef.current;

    if (container) {
      container.scrollTop =
        container.scrollHeight;
    }
  }, [
    transcripts.length,
    followTranscript,
  ]);

  useEffect(() => {
    if (!followTrace) {
      return;
    }

    const container =
      traceContainerRef.current;

    if (container) {
      container.scrollTop =
        container.scrollHeight;
    }
  }, [
    visibleEvents.length,
    eventFilter,
    followTrace,
  ]);

  const duration =
    call?.duration_ms ??
    (
      call?.started_at &&
      !isTerminalCall(call.status)
        ? Math.max(
            0,
            now -
              new Date(
                call.started_at
              ).getTime()
          )
        : null
    );

  function refreshSession() {
    void detail.refetch();
    eventStream.refresh();
  }
  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-[#111111] p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold tracking-widest text-orange-400">
              BACKEND SESSION
            </p>

            <h2 className="mt-3 text-2xl font-semibold">
              {call?.payer_name ??
                "Unlinked call"}
            </h2>

            <p className="mt-2 text-xs text-neutral-400">
              {call?.claim_number ??
                "No linked claim"}

              {" · "}

              {formatLabel(
                call?.direction ?? "unknown"
              )}
            </p>

            <p className="mt-3 break-all font-mono text-[10px] text-neutral-500">
              {callId}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {call && (
              <StatusBadge
                status={call.status}
              />
            )}

            <button
              onClick={onClose}
              aria-label="Close session"
              className="rounded-lg p-2 hover:bg-white/10"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] text-neutral-400">
              CONNECTED DURATION
            </p>

            <p className="mt-2 font-mono text-4xl font-semibold">
              {duration === null
                ? "--:--"
                : formatDuration(duration)}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <Radio
              size={15}
              className={
                connection === "connected"
                  ? "text-green-400"
                  : "text-amber-400"
              }
            />

            {formatLabel(connection)}
          </div>
        </div>

        {call?.outcome && (
          <div className="mt-5 rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-[10px] text-neutral-400">
              Call outcome
            </p>

            <p className="mt-1 text-sm font-medium">
              {formatLabel(call.outcome)}
            </p>
          </div>
        )}

        {detail.isPending && (
          <p className="mt-4 text-xs text-neutral-400">
            Loading session...
          </p>
        )}

        {detail.isError && (
          <p className="mt-4 text-xs text-red-400">
            {dashboardError(detail.error)}
          </p>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            label: "Persisted events loaded",
            value: eventStream.events.length,
            icon: Activity,
          },
          {
            label: "Transcript records",
            value: transcripts.length,
            icon: MessageSquare,
          },
          {
            label: "Event cursor",
            value: eventStream.cursor,
            icon: Database,
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-neutral-200 bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-neutral-500">
                  {item.label}
                </p>

                <Icon
                  size={15}
                  className="text-orange-500"
                />
              </div>

              <p className="mt-3 break-all font-mono text-xl font-semibold">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
        <div>
          <p className="text-xs font-medium">
            {eventStream.syncing
              ? "Synchronizing events..."
              : "Incremental event retrieval"}
          </p>

          <p className="mt-1 text-[10px] text-neutral-500">
            Last successful sync:{" "}
            {eventStream.lastSyncedAt
              ? new Date(
                  eventStream.lastSyncedAt
                ).toLocaleTimeString()
              : "—"}
          </p>
        </div>

        <button
          onClick={refreshSession}
          className="flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-xs font-medium"
        >
          <RefreshCw
            size={13}
            className={
              eventStream.syncing
                ? "animate-spin"
                : ""
            }
          />

          Sync now
        </button>
      </div>

      {eventStream.error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {eventStream.error}

          <button
            onClick={eventStream.refresh}
            className="ml-3 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <div className="flex items-center justify-between border-b border-neutral-100 p-5">
            <div>
              <h3 className="text-sm font-semibold">
                Live transcript
              </h3>

              <p className="mt-1 text-[10px] text-neutral-500">
                Persisted final transcript records
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-[10px] text-neutral-500">
                <input
                  type="checkbox"
                  checked={followTranscript}
                  onChange={(event) =>
                    setFollowTranscript(
                      event.target.checked
                    )
                  }
                  className="accent-orange-500"
                />

                Auto-scroll
              </label>
                
              <MessageSquare
                size={17}
                className="text-orange-500"
              />
            </div>
          </div>

          <div ref={transcriptContainerRef} className="max-h-[500px] min-h-[300px] space-y-4 overflow-y-auto p-5">
            {eventStream.loading && (
              <p className="text-xs text-neutral-500">
                Loading transcripts...
              </p>
            )}

            {!eventStream.loading &&
              transcripts.length === 0 && (
                <div className="py-20 text-center">
                  <MessageSquare
                    size={28}
                    className="mx-auto text-neutral-300"
                  />

                  <p className="mt-3 text-xs text-neutral-500">
                    No final transcripts received.
                  </p>
                </div>
              )}

            {transcripts.map((event) => {
              const assistant =
                event.payload.role === "assistant";

              const role = assistant
                ? "Voice agent"
                : event.payload.role === "remote"
                  ? "Remote party"
                  : "Unknown speaker";

              return (
                <div
                  key={event.id}
                  className={`flex ${
                    assistant
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl p-3 ${
                      assistant
                        ? "bg-orange-50"
                        : "bg-neutral-100"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-[10px] font-semibold">
                        {role}
                      </p>

                      <span className="font-mono text-[10px] text-neutral-500">
                        {eventTime(
                          event,
                          call?.created_at
                        )}
                      </span>
                    </div>

                    <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed">
                      {String(
                        event.payload.text ?? ""
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-neutral-100 p-4 text-[10px] leading-relaxed text-neutral-500">
            Assistant records represent generated
            TTS text, not confirmed telephone playback.
            Interim transcripts are not available
            in the current telemetry contract.
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 p-5">
            <div>
              <h3 className="text-sm font-semibold">
                Execution trace
              </h3>

              <p className="mt-1 text-[10px] text-neutral-500">
                {visibleEvents.length} loaded events
              </p>
            </div>

            <div className="flex items-center gap-3">
  <label className="flex cursor-pointer items-center gap-2 text-[10px] text-neutral-500">
    <input
      type="checkbox"
      checked={followTrace}
      onChange={(event) =>
        setFollowTrace(
          event.target.checked
        )
      }
      className="accent-orange-500"
    />

    Auto-scroll
  </label>

  <Terminal
    size={17}
    className="text-orange-500"
  />
</div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-neutral-100 p-3">
            {[
              ["all", "All"],
              ["state", "Call state"],
              ["engineering", "Engineering"],
              ["metrics", "Metrics"],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() =>
                  setEventFilter(value)
                }
                className={`rounded-md px-3 py-2 text-[10px] font-medium ${
                  eventFilter === value
                    ? "bg-[#111111] text-white"
                    : "bg-neutral-100 text-neutral-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
  ref={traceContainerRef}
  className="max-h-[500px] min-h-[300px] space-y-2 overflow-y-auto p-4"
>
            {eventStream.loading && (
              <p className="text-xs text-neutral-500">
                Loading execution events...
              </p>
            )}

            {!eventStream.loading &&
              visibleEvents.length === 0 && (
                <p className="py-16 text-center text-xs text-neutral-500">
                  No matching events.
                </p>
              )}

            {visibleEvents.map((event) => (
              <details
                key={event.id}
                className="rounded-lg border border-neutral-200 p-3"
              >
                <summary className="cursor-pointer">
                  <span className="mr-3 font-mono text-[10px] text-neutral-400">
                    {eventTime(
                      event,
                      call?.created_at
                    )}
                  </span>

                  <span className="break-all text-xs font-medium">
                    {event.event_type}
                  </span>
                </summary>

                <pre className="mt-3 max-h-60 overflow-auto rounded-lg bg-[#171717] p-3 font-mono text-[10px] leading-relaxed text-neutral-300">
                  {JSON.stringify(
                    event.payload,
                    null,
                    2
                  )}
                </pre>
              </details>
            ))}
          </div>

          <div className="border-t border-neutral-100 p-4 text-[10px] text-neutral-500">
            Ordered by persisted database event ID.
            Expand an event to inspect its payload.
          </div>
        </section>
      </div>
      <LiveLatencyPanel
        events={eventStream.events}
      />

      <LiveEngineeringPanel
        events={eventStream.events}
      />

      <LiveOutcomePanel
        call={call}
      />
    </div>
  );
}

export default function LiveCallMonitor() {
  const navigate = useNavigate();
  const token = useDashboardStore((s) => s.token);

  const authVersion = useDashboardStore(
    (s) => s.authVersion
  );

  const [searchParams, setSearchParams] =
  useSearchParams();

const selectedId =
  searchParams.get("call_id");

function setSelectedId(
  callId: string | null
) {
  setSearchParams(
    (previous) => {
      const next =
        new URLSearchParams(previous);

      if (callId) {
        next.set("call_id", callId);
      } else {
        next.delete("call_id");
      }

      return next;
    },
    { replace: true }
  );
}

  const activeCalls = useQuery({
    queryKey: [
      "dashboard",
      authVersion,
      "active-calls",
    ],

    queryFn: ({ signal }) =>
      getActiveCalls(token!, signal),

    enabled: !!token,
    retry: false,
    refetchInterval: 5000,
  });

  const calls =
    activeCalls.data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-widest text-orange-600">
            VOICE OPERATIONS
          </p>

          <h1 className="mt-2 text-[28px] font-bold tracking-tight">
            Live call monitor
          </h1>

          <p className="mt-1 text-xs text-neutral-500">
            Observe actual backend call sessions.
          </p>
        </div>

        <button
          onClick={() => {
          const id = window.prompt("Enter backend call ID");

          if (id?.trim()) {
            navigate(
              `/calls/live?call_id=${encodeURIComponent(id.trim())}`
            );
          }
        }}
        className="rounded-lg border border-neutral-200 bg-white px-4 py-3 text-xs font-medium"
      >
        Inspect call by ID
      </button>

        <button
          onClick={() =>
            void activeCalls.refetch()
          }
          className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-xs font-medium"
        >
          <RefreshCw
            size={14}
            className={
              activeCalls.isFetching
                ? "animate-spin"
                : ""
            }
          />

          Refresh sessions
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-4 text-xs text-neutral-600">
        <Database
          size={16}
          className="shrink-0 text-orange-500"
        />

        Backend sessions · Real-time monitoring
      </div>

      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">
              Active sessions
            </h2>

            <p className="mt-1 text-[10px] text-neutral-500">
              Non-terminal backend call records
            </p>
          </div>

          <span className="rounded-lg bg-neutral-100 px-3 py-2 font-mono text-xs">
            {calls.length}
          </span>
        </div>

        {activeCalls.isPending && (
          <p className="py-8 text-center text-xs text-neutral-500">
            Discovering active calls...
          </p>
        )}

        {activeCalls.isError && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">
            {dashboardError(activeCalls.error)}
          </p>
        )}

        {activeCalls.isSuccess &&
          calls.length === 0 && (
            <div className="py-10 text-center">
              <Phone
                size={28}
                className="mx-auto text-neutral-300"
              />

              <p className="mt-3 text-xs font-medium">
                No active call records
              </p>

              <p className="mt-2 text-[10px] text-neutral-500">
                New sessions will appear automatically.
              </p>
            </div>
          )}

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {calls.map((call) => (
            <button
              key={call.id}
              onClick={() =>
                setSelectedId(call.id)
              }
              className={`rounded-xl border p-4 text-left transition-colors ${
                selectedId === call.id
                  ? "border-orange-400 bg-orange-50"
                  : "border-neutral-200 hover:bg-neutral-50"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Phone
                  size={15}
                  className="text-orange-500"
                />

                <StatusBadge
                  status={call.status}
                />
              </div>

              <p className="mt-3 text-sm font-semibold">
                {call.payer_name ??
                  "Unlinked call"}
              </p>

              <p className="mt-1 text-xs text-neutral-500">
                {call.claim_number ??
                  "No linked claim"}
              </p>

              <p className="mt-3 font-mono text-[10px] text-neutral-400">
                {call.id.slice(0, 8)}
              </p>

              <div className="mt-3 flex items-center gap-1.5 text-[10px] text-neutral-500">
                <Clock3 size={12} />

                {new Date(
                  call.created_at
                ).toLocaleString()}
              </div>
            </button>
          ))}
        </div>

        {activeCalls.data?.has_more && (
          <p className="mt-4 text-xs text-amber-700">
            Showing the latest 100 non-terminal
            call records.
          </p>
        )}
      </section>

      {selectedId ? (
        <SessionMonitor
          key={selectedId}
          callId={selectedId}
          onClose={() =>
            setSelectedId(null)
          }
        />
      ) : (
        <section className="rounded-xl border border-dashed border-neutral-300 bg-white p-12 text-center">
          <Activity
            size={30}
            className="mx-auto text-neutral-300"
          />

          <h3 className="mt-4 text-sm font-semibold">
            Select a session to monitor
          </h3>

          <p className="mt-2 text-xs text-neutral-500">
            Transcripts and execution events
            will appear here.
          </p>
        </section>
      )}

      <p className="text-[10px] leading-relaxed text-neutral-500">
        Non-terminal database status does not
        independently prove an active telephone
        connection.
      </p>

      
    </div>
  );
}