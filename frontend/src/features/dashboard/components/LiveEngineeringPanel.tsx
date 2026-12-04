import { useMemo } from "react";

import {
  GitBranch,
  Keyboard,
  PauseCircle,
  RefreshCw,
  UserCheck,
  Voicemail,
  AudioLines,
  Wrench,
  Activity,
} from "lucide-react";

import type {
  BackendCallEvent,
} from "../types";

import {
  calculateEngineering,
} from "../liveAnalytics";

import {
  formatDuration,
  formatLabel,
} from "@/features/calls/utils/historyAnalytics";

export default function LiveEngineeringPanel({
  events,
}: {
  events: BackendCallEvent[];
}) {
  const stats = useMemo(
    () => calculateEngineering(events),
    [events]
  );

  const interruptions = events.filter(
  e => e.event_type === "interruption.observed"
).length;

const clears = events.filter(
  e => e.event_type === "audio.clear.requested"
).length;

const invocations = events.filter(
  e => e.event_type === "tool.invoked"
).length;

const results = events.filter(
  e => e.event_type === "tool.result"
);

const accepted = results.filter(
  e => e.payload.ok === true
).length;

const rejected = results.filter(
  e => e.payload.ok === false
).length;

  const indicators = [
    {
      label: "IVR detection",
      value: `${stats.ivrDetections} events`,
      description: "Recorded IVR detections",
      icon: GitBranch,
      observed: stats.ivrDetections > 0,
    },
    {
      label: "DTMF navigation",
      value: `${stats.dtmfQueued} queued`,
      description:
        `${stats.dtmfSent} sent events recorded`,
      icon: Keyboard,
      observed: stats.dtmfQueued > 0,
    },
    {
      label: "Hold detection",
      value: `${stats.holdStarts} starts`,
      description:
        stats.unmatchedHoldStart
          ? "Unmatched hold-start event"
          : "Recorded hold-start events",
      icon: PauseCircle,
      observed: stats.holdStarts > 0,
    },
    {
      label: "Hold recovery",
      value: `${stats.holdRecoveries} events`,
      description:
        stats.matchedHoldPeriods > 0
          ? `${formatDuration(
              stats.totalHoldMs
            )} total matched hold time`
          : "No matched hold periods",
      icon: RefreshCw,
      observed: stats.holdRecoveries > 0,
    },
    {
      label: "Human detection",
      value:
        stats.humanDetections > 0
          ? "Detected"
          : "Not observed",
      description:
        `${stats.humanDetections} confirmation events`,
      icon: UserCheck,
      observed: stats.humanDetections > 0,
    },
    {
      label: "Voicemail detection",
      value:
        stats.voicemailDetections > 0
          ? "Detected"
          : "Not observed",
      description:
        `${stats.voicemailDetections} detection events`,
      icon: Voicemail,
      observed: stats.voicemailDetections > 0,
    },
    {
  label: "Interruption / audio clear",
  value:
    interruptions || clears
      ? `${interruptions} interruptions`
      : "Not observed",
  description:
    `${clears} clear requests serialized; ` +
    "carrier clearance not verified",
  icon: AudioLines,
  observed: interruptions > 0 || clears > 0,
},
{
  label: "Tool execution",
  value:
    invocations || results.length
      ? `${invocations} invoked`
      : "Not observed",
  description:
    `${accepted} accepted · ${rejected} rejected`,
  icon: Wrench,
  observed: invocations > 0 || results.length > 0,
},
  ];

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">
            Engineering indicators
          </h3>

          <p className="mt-1 text-[10px] text-neutral-500">
            Derived from persisted call events
          </p>
        </div>

        <Activity
          size={18}
          className="text-orange-500"
        />
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {indicators.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-neutral-200 p-4"
            >
              <div className="flex items-center justify-between">
                <div
                  className={`rounded-lg p-2 ${
                    item.observed
                      ? "bg-orange-50 text-orange-600"
                      : "bg-neutral-100 text-neutral-400"
                  }`}
                >
                  <Icon size={17} />
                </div>

                {item.observed && (
                  <span className="rounded-full bg-green-50 px-2 py-1 text-[9px] font-medium text-green-700">
                    Observed
                  </span>
                )}
              </div>

              <p className="mt-4 text-[10px] text-neutral-500">
                {item.label}
              </p>

              <p className="mt-2 text-sm font-semibold">
                {item.value}
              </p>

              <p className="mt-2 text-[10px] leading-relaxed text-neutral-500">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl bg-neutral-50 p-4">
          <p className="text-xs font-semibold">
            DTMF queue sequence
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {stats.digits.length > 0 ? (
              stats.digits.map((digit, index) => (
                <div
                  key={`${index}-${digit}`}
                  className="flex items-center gap-2"
                >
                  {index > 0 && (
                    <span className="text-neutral-400">
                      →
                    </span>
                  )}

                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-orange-200 bg-orange-50 font-mono text-lg font-semibold text-orange-700">
                    {digit}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-neutral-500">
                No queued digits recorded.
              </p>
            )}
          </div>

          <p className="mt-3 text-[10px] text-neutral-500">
            Queued digits do not prove carrier
            delivery or successful menu navigation.
          </p>
        </div>

        <div className="rounded-xl bg-neutral-50 p-4">
          <p className="text-xs font-semibold">
            Latest answer classification
          </p>

          <p className="mt-3 text-lg font-semibold">
            {stats.answerType
              ? formatLabel(stats.answerType)
              : "Not recorded"}
          </p>

          {stats.answerConfidence !== null && (
            <>
              <div className="mt-3 flex items-center justify-between text-[10px] text-neutral-500">
                <span>Classifier confidence</span>

                <span className="font-mono">
                  {Math.round(
                    stats.answerConfidence * 100
                  )}%
                </span>
              </div>

              <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-200">
                <div
                  className="h-full rounded-full bg-orange-500"
                  style={{
                    width: `${
                      stats.answerConfidence * 100
                    }%`,
                  }}
                />
              </div>
            </>
          )}

          {stats.answerReason && (
            <p className="mt-3 text-[10px] leading-relaxed text-neutral-500">
              {stats.answerReason}
            </p>
          )}

          <p className="mt-3 text-[10px] text-neutral-500">
            {stats.classificationCount} recorded
            classification events
          </p>
        </div>
      </div>

      <p className="mt-4 text-[10px] leading-relaxed text-neutral-500">
        Observed indicates that an event was recorded,
        not that the complete engineering operation
        succeeded. Missing telemetry does not imply
        that a feature failed or did not execute.
      </p>
    </section>
  );
}