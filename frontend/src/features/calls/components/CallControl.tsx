import { useState } from "react";

import {
  PhoneOutgoing,
  PhoneOff,
  FlaskConical,
  ChevronDown,
  Radio,
} from "lucide-react";

import { toast } from "sonner";

import { useCallStore } from "../store/callStore";

import {
  terminalStatuses,
  type SimulationScenario,
} from "../types/call";

import {
  startSimulation,
  stopSimulation,
} from "@/mocks/callSimulator";

const inputClass =
  "h-10 w-full rounded-lg border border-neutral-200 " +
  "bg-white px-3 text-xs outline-none " +
  "focus:border-orange-500 focus:ring-2 " +
  "focus:ring-orange-100";

const scenarioLabels: Record<
  SimulationScenario,
  string
> = {
  advanced: "Full engineering demo",
  nested_ivr: "Nested IVR + hold recovery",
  normal: "Direct human conversation",
  voicemail: "Voicemail detection",
};

export default function CallControl() {
  const session = useCallStore((s) => s.session);

  const [scenario, setScenario] =
    useState<SimulationScenario>("advanced");

  const active =
    session !== null &&
    !terminalStatuses.includes(session.status);

  function handleStart() {
    const started = startSimulation({
      payer: "Demo Insurance",
      phoneNumber: "+91 XXXXX XXXXX",
      claimNumber: "DEMO-CL-001",
      scenario,
    });

    if (started) {
      toast.success("Simulation started");
    }
  }

  if (active && session) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-orange-200 bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
            <Radio size={18} />
          </div>

          <div>
            <p className="text-xs font-semibold">
              {scenarioLabels[session.scenario]}
            </p>

            <p className="mt-1 text-[11px] text-neutral-500">
              Simulation running · No real phone call
            </p>
          </div>
        </div>

        <button
          onClick={stopSimulation}
          className="flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
        >
          <PhoneOff size={14} />
          End simulation
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">
            Call configuration
          </h2>

          <p className="mt-1 text-xs text-neutral-500">
            Configure an outbound demonstration.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1.5 text-[11px] font-medium text-orange-700">
          <FlaskConical size={13} />
          Simulation mode
        </div>
      </div>

      <div className="mt-4 grid items-end gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.3fr_auto]">
        <label className="block">
          <span className="mb-2 block text-xs font-medium">
            Destination payer
          </span>

          <input
            value="Demo Insurance"
            readOnly
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-medium">
            Claim number
          </span>

          <input
            value="DEMO-CL-001"
            readOnly
            className={`${inputClass} font-mono`}
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-medium">
            Call scenario
          </span>

          <div className="relative">
            <select
              value={scenario}
              onChange={(e) =>
                setScenario(
                  e.target.value as SimulationScenario
                )
              }
              className={`${inputClass} appearance-none pr-8`}
            >
              {Object.entries(scenarioLabels).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                )
              )}
            </select>

            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-3 top-3 text-neutral-400"
            />
          </div>
        </label>

        <button
          onClick={handleStart}
          className="flex h-10 items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 text-xs font-semibold text-white hover:bg-orange-600"
        >
          <PhoneOutgoing size={15} />
          Start simulation
        </button>
      </div>
    </section>
  );
}