import { useState } from "react";

import {
  X,
  Clock,
  MessageSquare,
  Terminal,
  FileText,
  Activity,
  ListTree,
  Copy,
} from "lucide-react";

import { toast } from "sonner";

import type {
  HistoricalCall,
} from "../store/historyStore";

import {
  callDuration,
  formatDuration,
  formatLabel,
  scenarioLabel,
} from "../utils/historyAnalytics";

type InspectorTab =
  | "transcript"
  | "events"
  | "tools"
  | "outcome"
  | "latency";

const tabs = [
  {
    value: "transcript",
    label: "Transcript",
    icon: MessageSquare,
  },
  {
    value: "events",
    label: "Events",
    icon: ListTree,
  },
  {
    value: "tools",
    label: "Tools",
    icon: Terminal,
  },
  {
    value: "outcome",
    label: "Outcome",
    icon: FileText,
  },
  {
    value: "latency",
    label: "Latency",
    icon: Activity,
  },
] as const;

function EmptyState({
  message,
}: {
  message: string;
}) {
  return (
    <div className="py-12 text-center text-xs text-neutral-500">
      {message}
    </div>
  );
}

function JsonBlock({
  value,
}: {
  value: unknown;
}) {
  const json = JSON.stringify(value, null, 2);

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        json ?? ""
      );

      toast.success("JSON copied");
    } catch {
      toast.error("Unable to copy JSON");
    }
  }

  return (
    <div className="overflow-hidden rounded-lg bg-[#171717] text-white">
      <div className="flex justify-end border-b border-white/10 p-2">
        <button
          onClick={() => void copy()}
          aria-label="Copy JSON"
          className="rounded p-1 text-neutral-400 hover:text-white"
        >
          <Copy size={14} />
        </button>
      </div>

      <pre className="max-h-72 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-neutral-300">
        {json}
      </pre>
    </div>
  );
}

export default function HistoryInspector({
  record,
  onClose,
}: {
  record: HistoricalCall;
  onClose: () => void;
}) {
  const [tab, setTab] =
    useState<InspectorTab>("transcript");

  const { session } = record;

  const tools = record.events.filter(
    (event) => event.type === "simulation.tool"
  );

  function elapsed(timestamp: number) {
    return `+${Math.max(
      0,
      (timestamp - session.startedAt) / 1000
    ).toFixed(2)}s`;
  }

  const stats = [
    {
      label: "Duration",
      value: formatDuration(callDuration(record)),
    },
    {
      label: "Transcript turns",
      value: record.transcripts.length,
    },
    {
      label: "Events",
      value: record.events.length,
    },
    {
      label: "Tool calls",
      value: tools.length,
    },
  ];

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="bg-[#111111] p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] tracking-widest text-orange-400">
              HISTORICAL SESSION
            </p>

            <h2 className="mt-2 text-lg font-semibold">
              {scenarioLabel(session.scenario)}
            </h2>

            <p className="mt-2 text-xs text-neutral-400">
              {session.claimNumber} · {session.payer}
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close session inspector"
            className="rounded-md p-1 text-neutral-400 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-white/10 bg-white/5 p-3"
            >
              <p className="text-[10px] text-neutral-400">
                {item.label}
              </p>

              <p className="mt-2 font-mono text-lg font-semibold">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-neutral-400">
          <span className="flex items-center gap-1.5">
            <Clock size={13} />
            {new Date(
              session.startedAt
            ).toLocaleString()}
          </span>

          <span>
            {formatLabel(session.status)}
          </span>

          <span>
            {formatLabel(
              session.outcome ?? "unknown"
            )}
          </span>
        </div>

        <p className="mt-3 break-all font-mono text-[10px] text-neutral-500">
          {session.id}
        </p>
      </div>

      <div className="flex overflow-x-auto border-b border-neutral-200 px-3">
        {tabs.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.value}
              onClick={() => setTab(item.value)}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-medium ${
                tab === item.value
                  ? "border-orange-500 text-orange-600"
                  : "border-transparent text-neutral-500 hover:text-neutral-900"
              }`}
            >
              <Icon size={14} />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="max-h-[560px] overflow-y-auto p-5">
        {tab === "transcript" && (
          <div className="space-y-4">
            {record.transcripts.length === 0 && (
              <EmptyState message="No transcript recorded." />
            )}

            {record.transcripts.map((message) => (
              <div
                key={message.id}
                className={`rounded-xl p-4 ${
                  message.role === "assistant"
                    ? "bg-orange-50"
                    : "bg-neutral-100"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold">
                    {message.role === "assistant"
                      ? "Voice agent"
                      : "Remote party"}
                  </span>

                  <span className="font-mono text-[10px] text-neutral-500">
                    {elapsed(message.timestamp)}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-neutral-700">
                  {message.text}
                </p>

                {"interrupted" in message &&
                  message.interrupted === true && (
                    <p className="mt-2 text-[10px] font-medium text-orange-700">
                      Interrupted by recipient
                    </p>
                  )}
              </div>
            ))}
          </div>
        )}

        {tab === "events" && (
          <div className="space-y-3">
            {record.events.length === 0 && (
              <EmptyState message="No events recorded." />
            )}

            {record.events.map((event) => (
              <details
                key={event.id}
                className="rounded-lg border border-neutral-200 p-3"
              >
                <summary className="cursor-pointer">
                  <span className="text-xs font-semibold">
                    {event.label}
                  </span>

                  <span className="ml-3 font-mono text-[10px] text-neutral-500">
                    {elapsed(event.timestamp)}
                  </span>
                </summary>

                <p className="mt-2 font-mono text-[10px] text-orange-600">
                  {event.type}
                </p>

                {event.description && (
                  <p className="mt-2 text-xs text-neutral-500">
                    {event.description}
                  </p>
                )}

                {event.payload && (
                  <div className="mt-3">
                    <JsonBlock value={event.payload} />
                  </div>
                )}
              </details>
            ))}
          </div>
        )}

        {tab === "tools" && (
          <div className="space-y-3">
            {tools.length === 0 && (
              <EmptyState message="No tool invocations recorded." />
            )}

            {tools.map((event, index) => {
              const result = event.payload?.result as
                | { ok?: boolean }
                | undefined;

              return (
                <details
                  key={event.id}
                  className="rounded-lg border border-neutral-200 p-4"
                >
                  <summary className="cursor-pointer">
                    <span className="font-mono text-xs font-semibold">
                      #{index + 1} {event.label}
                    </span>

                    <span
                      className={`ml-3 text-[10px] font-medium ${
                        result?.ok === true
                          ? "text-emerald-600"
                          : result?.ok === false
                            ? "text-red-600"
                            : "text-neutral-500"
                      }`}
                    >
                      {result?.ok === true
                        ? "Success"
                        : result?.ok === false
                          ? "Rejected"
                          : "Unknown"}
                    </span>
                  </summary>

                  <p className="mt-2 font-mono text-[10px] text-neutral-500">
                    {elapsed(event.timestamp)}
                  </p>

                  <div className="mt-3">
                    <JsonBlock
                      value={event.payload ?? {}}
                    />
                  </div>
                </details>
              );
            })}
          </div>
        )}

        {tab === "outcome" && (
          <div>
            <div className="mb-4 rounded-lg bg-neutral-50 p-4">
              <p className="text-xs text-neutral-500">
                Session outcome
              </p>

              <p className="mt-2 text-sm font-semibold">
                {formatLabel(
                  session.outcome ?? "unknown"
                )}
              </p>
            </div>

            {record.claimResult ? (
              <JsonBlock value={record.claimResult} />
            ) : (
              <EmptyState message="No structured claim result recorded." />
            )}
          </div>
        )}

        {tab === "latency" && (
          <div className="space-y-4">
            {(["stt", "llm", "tts"] as const).map(
              (service) => {
                const samples = record.metrics.filter(
                  (metric) =>
                    metric.service === service
                );

                const average =
                  samples.length > 0
                    ? Math.round(
                        samples.reduce(
                          (sum, metric) =>
                            sum + metric.value,
                          0
                        ) / samples.length
                      )
                    : 0;

                return (
                  <div
                    key={service}
                    className="rounded-lg border border-neutral-200 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold uppercase">
                        {service}
                      </span>

                      <span className="font-mono text-sm font-semibold">
                        {samples.length
                          ? `${average} ms`
                          : "—"}
                      </span>
                    </div>

                    <p className="mt-2 text-[11px] text-neutral-500">
                      {samples.length} simulated samples
                    </p>

                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                      <div
                        className="h-full rounded-full bg-orange-500"
                        style={{
                          width: `${Math.min(
                            (average / 1500) * 100,
                            100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </div>

      <div className="border-t border-neutral-100 px-5 py-3 text-[10px] text-neutral-500">
        Read-only synthetic session snapshot.
        Inspecting history does not modify active calls.
      </div>
    </section>
  );
}