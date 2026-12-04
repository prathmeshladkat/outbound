import {
  Mic,
  BrainCircuit,
  Volume2,
} from "lucide-react";

import { useCallStore } from "../store/callStore";

const services = [
  {
    key: "stt",
    label: "Speech recognition",
    provider: "Deepgram Nova-3",
    icon: Mic,
  },
  {
    key: "llm",
    label: "Language model",
    provider: "Google Gemini",
    icon: BrainCircuit,
  },
  {
    key: "tts",
    label: "Speech synthesis",
    provider: "Deepgram",
    icon: Volume2,
  },
] as const;

export default function LatencyMetrics() {
  const metrics = useCallStore((s) => s.metrics);

  return (
    <section>
      <div className="mb-4">
        <h2 className="text-sm font-semibold">
          Pipeline performance
        </h2>

        <p className="mt-1 text-xs text-neutral-500">
          Simulated time to first byte by service
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {services.map((service) => {
          const samples = metrics.filter(
            (metric) =>
              metric.service === service.key
          );

          const latest = samples.at(-1)?.value;

          const average = samples.length
            ? Math.round(
                samples.reduce(
                  (sum, metric) =>
                    sum + metric.value,
                  0
                ) / samples.length
              )
            : null;

          const Icon = service.icon;

          return (
            <div
              key={service.key}
              className="rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                  <Icon size={18} />
                </div>

                <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">
                  {service.key} / TTFB
                </span>
              </div>

              <p className="mt-4 text-xs font-medium text-neutral-500">
                {service.label}
              </p>

              <p className="mt-2 font-mono text-3xl font-semibold tracking-tight">
                {latest ?? "—"}

                <span className="ml-1.5 text-xs font-normal text-neutral-400">
                  ms
                </span>
              </p>

              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-full rounded-full bg-orange-500 transition-all duration-500"
                  style={{
                    width: `${Math.min(
                      ((latest ?? 0) / 1500) * 100,
                      100
                    )}%`,
                  }}
                />
              </div>

              <div className="mt-4 flex justify-between gap-2 border-t border-neutral-100 pt-3">
                <div>
                  <p className="text-[10px] text-neutral-400">
                    Average
                  </p>

                  <p className="mt-1 font-mono text-xs">
                    {average ?? "—"} ms
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[10px] text-neutral-400">
                    Samples
                  </p>

                  <p className="mt-1 font-mono text-xs">
                    {samples.length}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-[11px] text-neutral-400">
                {service.provider}
              </p>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] text-neutral-400">
        Synthetic service-level TTFB values.
        These are not measured end-to-end call latency.
      </p>
    </section>
  );
}