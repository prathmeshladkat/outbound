import { useEffect, useState } from "react";

import {
  AudioWaveform,
  PhoneCall,
  PhoneOff,
  Check,
  Circle,
  Radio,
} from "lucide-react";

import { useCallStore } from "../store/callStore";
import { terminalStatuses } from "../types/call";

const activityLabels = {
  idle: "Inactive",
  listening: "Listening",
  agent_speaking: "Agent speaking",
  recipient_speaking: "Recipient speaking",
  processing: "Processing",
  interrupted: "Barge-in detected",
};

function formatDuration(ms: number) {
  const seconds = Math.max(
    0,
    Math.floor(ms / 1000)
  );

  return (
    String(Math.floor(seconds / 60))
      .padStart(2, "0") +
    ":" +
    String(seconds % 60).padStart(2, "0")
  );
}

export default function CallSession() {
  const session = useCallStore((s) => s.session);
  const activity = useCallStore((s) => s.activity);
  const events = useCallStore((s) => s.events);

  const [now, setNow] = useState(Date.now);

  const active =
    session !== null &&
    !terminalStatuses.includes(session.status);

  useEffect(() => {
    if (!active) return;

    const timer = setInterval(
      () => setNow(Date.now()),
      250
    );

    return () => clearInterval(timer);
  }, [active]);

  const duration = session
    ? formatDuration(
        (session.endedAt ?? now) -
          session.startedAt
      )
    : "00:00";

  const speaking =
    active &&
    (
      activity === "agent_speaking" ||
      activity === "recipient_speaking"
    );

  const hasEvent = (type: string) =>
    events.some((event) => event.type === type);

  const stages = [
    {
      label: "Initiated",
      reached: session !== null,
      current:
        session?.status === "initiated" ||
        session?.status === "ringing",
    },
    {
      label: "Answered",
      reached: hasEvent("call.connected"),
      current: session?.status === "answered",
    },
    {
      label: "IVR",
      reached: hasEvent("ivr.detected"),
      current:
        session?.status === "ivr_detected" ||
        session?.status === "ivr_navigation",
    },
    {
      label: "Hold",
      reached: hasEvent("hold.started"),
      current: session?.status === "hold",
    },
    {
      label: "Human",
      reached: hasEvent("human.detected"),
      current:
        session?.status === "human_connected",
    },
    {
      label: "Ended",
      reached: session !== null && !active,
      current: false,
    },
  ];

  const activityLabel =
    session?.status === "hold"
      ? "On hold · LLM suspended"
      : active
        ? activityLabels[activity]
        : session?.outcome?.replaceAll("_", " ") ??
          "Ready to simulate";

  return (
    <section className="overflow-hidden rounded-2xl bg-[#111111] p-5 text-white">
      <div className="grid items-center gap-5 xl:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-orange-500">
            {active ? (
              <PhoneCall size={20} />
            ) : (
              <PhoneOff size={20} />
            )}
          </div>

          <div>
            <h2 className="text-base font-semibold">
              {session?.payer ?? "No active call"}
            </h2>

            <p className="mt-1 font-mono text-[10px] text-neutral-400">
              {session
                ? `${session.claimNumber} · PSTN`
                : "Awaiting simulation"}
            </p>

            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2 py-1 text-[10px] capitalize text-neutral-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  active
                    ? "animate-pulse bg-orange-500"
                    : "bg-neutral-500"
                }`}
              />

              {session?.status.replaceAll(
                "_",
                " "
              ) ?? "Standby"}
            </div>
          </div>
        </div>

        <div className="xl:px-6">
          <p className="font-mono text-[9px] tracking-widest text-neutral-400">
            CALL DURATION
          </p>

          <p className="mt-1 font-mono text-4xl font-medium tracking-tight">
            {duration}
          </p>

          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-orange-400">
            <Radio size={12} />
            {activityLabel}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] tracking-widest text-neutral-400">
              VOICE ACTIVITY
            </span>

            <AudioWaveform
              size={15}
              className="text-orange-500"
            />
          </div>

          <div className="flex h-14 items-center justify-center gap-[3px] overflow-hidden">
            {Array.from(
              { length: 40 },
              (_, index) => {
                const height = speaking
                  ? 5 +
                    Math.abs(
                      Math.sin(index * 0.81) *
                      Math.cos(index * 0.14)
                    ) * 44
                  : 3;

                return (
                  <div
                    key={index}
                    className={`w-[3px] shrink-0 rounded-full transition-all duration-200 ${
                      speaking
                        ? "bg-orange-500"
                        : "bg-neutral-700"
                    }`}
                    style={{ height }}
                  />
                );
              }
            )}
          </div>

          <p className="text-center text-[9px] text-neutral-400">
            Simulated voice activity
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-y-4 border-t border-white/10 pt-4 sm:grid-cols-6">
        {stages.map((stage) => (
          <div
            key={stage.label}
            className="flex items-center justify-center gap-2"
          >
            <div
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                stage.current
                  ? "bg-orange-500 text-white"
                  : stage.reached
                    ? "bg-orange-500/15 text-orange-500"
                    : "bg-white/5 text-neutral-500"
              }`}
            >
              {stage.current ? (
                <Radio size={12} />
              ) : stage.reached ? (
                <Check size={12} />
              ) : (
                <Circle size={10} />
              )}
            </div>

            <span
              className={`text-[11px] ${
                stage.reached
                  ? "text-neutral-200"
                  : "text-neutral-500"
              }`}
            >
              {stage.label}
            </span>
          </div>
        ))}
      </div>

      {session && (
        <p className="mt-4 break-all border-t border-white/10 pt-3 font-mono text-[9px] text-neutral-400">
          SESSION ID: {session.id}
        </p>
      )}
    </section>
  );
}