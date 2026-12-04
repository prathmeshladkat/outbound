import {
  GitBranch,
  PauseCircle,
  AudioWaveform,
  ShieldCheck,
} from "lucide-react";

import { useCallStore } from "../store/callStore";

export default function EngineeringIndicators() {
  const events = useCallStore((s) => s.events);

  const count = (type: string) =>
    events.filter(
      (event) => event.type === type
    ).length;

  const indicators = [
    {
      label: "DTMF queued",
      value: count("dtmf.queued"),
      icon: GitBranch,
    },
    {
      label: "Hold events",
      value: count("hold.started"),
      icon: PauseCircle,
    },
    {
      label: "Interruptions",
      value: count("simulation.barge_in"),
      icon: AudioWaveform,
    },
    {
      label: "Confirmation",
      value: count(
        "simulation.confirmation_accepted"
      )
        ? "Accepted"
        : "Pending",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {indicators.map((indicator) => {
        const Icon = indicator.icon;

        const detected =
          typeof indicator.value === "number"
            ? indicator.value > 0
            : indicator.value === "Accepted";

        return (
          <div
            key={indicator.label}
            className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3.5"
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                detected
                  ? "bg-orange-50 text-orange-600"
                  : "bg-neutral-100 text-neutral-400"
              }`}
            >
              <Icon size={17} />
            </div>

            <div>
              <p className="text-[10px] font-medium text-neutral-500">
                {indicator.label}
              </p>

              <p className="mt-1 font-mono text-sm font-semibold">
                {indicator.value}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}