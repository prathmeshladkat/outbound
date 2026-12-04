import {
  FlaskConical,
  CircleCheck,
  FileText,
} from "lucide-react";

import CallControl from
  "@/features/calls/components/CallControl";

import EngineeringIndicators from
  "@/features/calls/components/EngineeringIndicators";

import CallSession from
  "@/features/calls/components/CallSession";

import LiveTranscript from
  "@/features/calls/components/LiveTranscript";

import ExecutionTrace from
  "@/features/calls/components/ExecutionTrace";

import LatencyMetrics from
  "@/features/calls/components/LatencyMetrics";

import { useCallStore } from
  "@/features/calls/store/callStore";

import ToolInspector from
  "@/features/calls/components/ToolInspector";

function ClaimOutcome() {
  const result = useCallStore((s) => s.claimResult);

  if (!result) return null;

  const fields = [
    {
      label: "Claim status",
      value: result.status.replaceAll("_", " "),
    },
    {
      label: "Representative",
      value: result.representative,
    },
    {
      label: "Reference number",
      value: result.referenceNumber,
    },
    {
      label: "Processing timeline",
      value: result.processingTimeline,
    },
  ];

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
            <FileText size={20} />
          </div>

          <div>
            <h2 className="text-sm font-semibold">
              Structured claim outcome
            </h2>

            <p className="mt-1 text-xs text-neutral-400">
              Information extracted from conversation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
          <CircleCheck size={14} />
          {result.confirmed
            ? "Simulated confirmation"
            : "Pending confirmation"}
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {fields.map((field) => (
          <div
            key={field.label}
            className="rounded-lg border border-neutral-100 bg-neutral-50 p-4"
          >
            <p className="text-[11px] text-neutral-500">
              {field.label}
            </p>

            <p className="mt-2 text-sm font-semibold capitalize">
              {field.value}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-4 text-[11px] text-neutral-400">
        This result exists in frontend memory only.
        No database record has been created.
      </p>
    </section>
  );
}

export default function CallMonitor() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />

            <span className="text-[10px] font-semibold tracking-[1.5px] text-neutral-500">
              VOICE OPERATIONS
            </span>
          </div>

          <h1 className="text-[28px] font-bold tracking-[-1px]">
            Call monitor
          </h1>

          <p className="mt-1 text-xs text-neutral-500">
            Real-time conversation and execution inspection.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-orange-100 bg-orange-50 px-3 py-2 text-[11px] text-orange-800">
          <FlaskConical size={14} />
          Synthetic events · No real calls
        </div>
      </div>

      <CallControl />

      <CallSession />

      <EngineeringIndicators />

      <div className="grid items-start gap-4 xl:grid-cols-[1.3fr_1fr]">
        <LiveTranscript />
        <ExecutionTrace />
      </div>

      <ClaimOutcome />

      <ToolInspector />

      <LatencyMetrics />
    </div>
  );
}