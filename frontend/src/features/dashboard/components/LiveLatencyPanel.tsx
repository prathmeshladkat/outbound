import { useMemo } from "react";

import {
  Timer,
  Mic,
  BrainCircuit,
  AudioLines,
} from "lucide-react";

import type {
  BackendCallEvent,
} from "../types";

import {
  calculateLiveLatency,
} from "../liveAnalytics";

const descriptions = {
  STT: "Deepgram speech recognition",
  LLM: "Gemini inference",
  TTS: "Deepgram speech synthesis",
};

const icons = {
  STT: Mic,
  LLM: BrainCircuit,
  TTS: AudioLines,
};

function displayMs(value: number | null) {
  return value === null
    ? "—"
    : `${value} ms`;
}

export default function LiveLatencyPanel({
  events,
}: {
  events: BackendCallEvent[];
}) {
  const statistics = useMemo(
    () => calculateLiveLatency(events),
    [events]
  );

  const scale = Math.max(
    1,
    ...statistics.map(
      (item) => item.average ?? 0
    )
  );

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">
            Pipeline latency
          </h3>

          <p className="mt-1 text-[10px] text-neutral-500">
            Persisted time-to-first-byte metrics
          </p>
        </div>

        <Timer
          size={18}
          className="text-orange-500"
        />
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-3">
        {statistics.map((item) => {
          const service =
            item.service as keyof typeof icons;

          const Icon = icons[service];

          return (
            <div
              key={item.service}
              className="rounded-xl border border-neutral-200 p-4"
            >
              <div className="flex items-center justify-between">
                <div className="rounded-lg bg-orange-50 p-2">
                  <Icon
                    size={17}
                    className="text-orange-600"
                  />
                </div>

                <span className="font-mono text-[10px] text-neutral-500">
                  {item.samples} samples
                </span>
              </div>

              <p className="mt-4 text-xs font-semibold">
                {item.service}
              </p>

              <p className="mt-1 text-[10px] text-neutral-500">
                {descriptions[service]}
              </p>

              <p className="mt-4 font-mono text-3xl font-semibold tracking-tight">
                {item.average ?? "—"}

                {item.average !== null && (
                  <span className="ml-1 text-xs font-normal text-neutral-500">
                    ms
                  </span>
                )}
              </p>

              <p className="mt-1 text-[10px] text-neutral-500">
                Average TTFB
              </p>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-full rounded-full bg-orange-500 transition-all duration-500"
                  style={{
                    width: `${
                      ((item.average ?? 0) /
                        scale) *
                      100
                    }%`,
                  }}
                />
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-neutral-100 pt-4">
                {[
                  ["Minimum", item.minimum],
                  ["Maximum", item.maximum],
                  ["P50", item.p50],
                  ["P95", item.p95],
                  ["Latest", item.latest],
                ].map(([label, value]) => (
                  <div key={String(label)}>
                    <p className="text-[10px] text-neutral-500">
                      {label}
                    </p>

                    <p className="mt-1 font-mono text-xs font-medium">
                      {displayMs(
                        value as number | null
                      )}
                    </p>
                  </div>
                ))}
              </div>

              {item.samples === 0 && (
                <p className="mt-4 text-[10px] text-neutral-500">
                  No matching TTFB samples.
                </p>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-[10px] leading-relaxed text-neutral-500">
        Percentiles use the nearest-rank method.
        Small sample sizes are not representative
        production benchmarks. Service TTFB
        measurements are not end-to-end
        conversational latency.
      </p>
    </section>
  );
}