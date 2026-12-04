import { useState } from "react";

import {
  Terminal,
  CheckCircle2,
  ShieldX,
  CircleHelp,
  ChevronRight,
  Copy,
  Wrench,
  FlaskConical,
} from "lucide-react";

import { toast } from "sonner";

import { useCallStore } from "../store/callStore";

type ToolFilter =
  | "all"
  | "success"
  | "rejected";

type ToolStatus =
  | "success"
  | "rejected"
  | "unknown";

function JsonPanel({
  title,
  value,
}: {
  title: string;
  value: unknown;
}) {
  const json =
    JSON.stringify(value ?? {}, null, 2) ?? "{}";

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(json);
      toast.success("JSON copied");
    } catch {
      toast.error("Unable to copy JSON");
    }
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-white/10">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-3 py-2.5">
        <span className="font-mono text-[10px] tracking-widest text-neutral-400">
          {title}
        </span>

        <button
          onClick={() => void handleCopy()}
          aria-label={`Copy ${title}`}
          className="text-neutral-400 hover:text-white"
        >
          <Copy size={13} />
        </button>
      </div>

      <pre className="max-h-[260px] overflow-auto p-3 font-mono text-[11px] leading-relaxed text-neutral-300">
        {json}
      </pre>
    </div>
  );
}

export default function ToolInspector() {
  const events = useCallStore((s) => s.events);
  const session = useCallStore((s) => s.session);

  const [filter, setFilter] =
    useState<ToolFilter>("all");

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const invocations = events
    .filter(
      (event) => event.type === "simulation.tool"
    )
    .map((event, index) => {
      const payload = event.payload ?? {};

      const result = payload.result as
        | Record<string, unknown>
        | undefined;

      const status: ToolStatus =
        result?.ok === true
          ? "success"
          : result?.ok === false
            ? "rejected"
            : "unknown";

      return {
        id: event.id,
        index: index + 1,
        name: String(
          payload.tool ?? event.label
        ),
        arguments: payload.arguments ?? {},
        result: result ?? {},
        description: event.description,
        timestamp: event.timestamp,
        status,
      };
    });

  const successful = invocations.filter(
    (item) => item.status === "success"
  ).length;

  const rejected = invocations.filter(
    (item) => item.status === "rejected"
  ).length;

  const filtered = invocations.filter(
    (item) =>
      filter === "all" ||
      item.status === filter
  );

  const selected =
    filtered.find(
      (item) => item.id === selectedId
    ) ??
    filtered[filtered.length - 1];

  const filters: {
    value: ToolFilter;
    label: string;
  }[] = [
    {
      value: "all",
      label: "All calls",
    },
    {
      value: "success",
      label: "Successful",
    },
    {
      value: "rejected",
      label: "Rejected",
    },
  ];

  const stats = [
    {
      label: "Invocations",
      value: invocations.length,
      color: "text-neutral-900",
    },
    {
      label: "Successful",
      value: successful,
      color: "text-emerald-700",
    },
    {
      label: "Rejected",
      value: rejected,
      color: "text-red-600",
    },
  ];

  return (
    <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
            <Terminal size={20} />
          </div>

          <div>
            <h2 className="text-sm font-semibold">
              Tool execution inspector
            </h2>

            <p className="mt-1 text-[11px] text-neutral-500">
              Function arguments, results and
              validation decisions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1.5 text-[10px] font-medium text-orange-700">
          <FlaskConical size={12} />
          Synthetic invocations
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 px-5 pb-5">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-neutral-100 bg-neutral-50 p-3"
          >
            <p className="text-[10px] font-medium text-neutral-500">
              {stat.label}
            </p>

            <p
              className={`mt-1.5 font-mono text-xl font-semibold ${stat.color}`}
            >
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 border-y border-neutral-100 px-5 py-3">
        {filters.map((item) => (
          <button
            key={item.value}
            onClick={() =>
              setFilter(item.value)
            }
            aria-pressed={
              filter === item.value
            }
            className={`rounded-md border px-3 py-1.5 text-[11px] font-medium ${
              filter === item.value
                ? "border-orange-200 bg-orange-50 text-orange-700"
                : "border-neutral-200 text-neutral-500 hover:bg-neutral-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
          <Wrench
            size={28}
            className="text-neutral-300"
          />

          <p className="mt-3 text-sm font-medium">
            {invocations.length === 0
              ? "No tool invocations yet"
              : "No matching invocations"}
          </p>

          <p className="mt-2 text-xs text-neutral-500">
            {invocations.length === 0
              ? "Start a claim follow-up simulation."
              : "Select another filter to inspect tools."}
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <div className="max-h-[440px] overflow-y-auto border-b border-neutral-100 p-3 xl:border-b-0 xl:border-r">
            {filtered.map((item) => {
              const active =
                selected?.id === item.id;

              const Icon =
                item.status === "success"
                  ? CheckCircle2
                  : item.status === "rejected"
                    ? ShieldX
                    : CircleHelp;

              const color =
                item.status === "success"
                  ? "text-emerald-600"
                  : item.status === "rejected"
                    ? "text-red-600"
                    : "text-neutral-400";

              const elapsed = Math.max(
                0,
                (
                  item.timestamp -
                  (
                    session?.startedAt ??
                    item.timestamp
                  )
                ) / 1000
              );

              return (
                <button
                  key={item.id}
                  onClick={() =>
                    setSelectedId(item.id)
                  }
                  className={`mb-1 flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? "border-orange-200 bg-orange-50/60"
                      : "border-transparent hover:bg-neutral-50"
                  }`}
                >
                  <Icon
                    size={17}
                    className={`mt-0.5 shrink-0 ${color}`}
                  />

                  <div className="min-w-0 flex-1">
                    <p className="break-all font-mono text-[11px] font-semibold">
                      {item.name}
                    </p>

                    <p className="mt-1 text-[10px] text-neutral-500">
                      #{item.index} ·
                      {" "}
                      +{elapsed.toFixed(2)}s
                    </p>

                    {item.description && (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <ChevronRight
                    size={14}
                    className="mt-0.5 shrink-0 text-neutral-400"
                  />
                </button>
              );
            })}
          </div>

          {selected && (
            <div className="min-w-0 bg-[#141414] p-4 text-white">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[9px] tracking-widest text-neutral-400">
                    FUNCTION INVOCATION
                    {" "}
                    #{selected.index}
                  </p>

                  <h3 className="mt-2 break-all font-mono text-xs font-semibold text-orange-400">
                    {selected.name}
                  </h3>
                </div>

                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
                    selected.status === "success"
                      ? "bg-emerald-500/10 text-emerald-400"
                      : selected.status === "rejected"
                        ? "bg-red-500/10 text-red-400"
                        : "bg-white/10 text-neutral-400"
                  }`}
                >
                  {selected.status}
                </span>
              </div>

              <div className="space-y-3">
                <JsonPanel
                  title="ARGUMENTS"
                  value={selected.arguments}
                />

                <JsonPanel
                  title="RESULT"
                  value={selected.result}
                />
              </div>

              {selected.status === "rejected" && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/5 p-3">
                  <ShieldX
                    size={15}
                    className="mt-0.5 shrink-0 text-red-400"
                  />

                  <div>
                    <p className="text-xs font-medium text-red-400">
                      Request rejected
                    </p>

                    <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
                      The simulated function
                      returned an unsuccessful
                      result. Inspect the error
                      payload for details.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="border-t border-neutral-100 px-5 py-3 text-[10px] text-neutral-500">
        Derived from frontend execution events.
        No external functions or database
        operations are executed here.
      </div>
    </section>
  );
}