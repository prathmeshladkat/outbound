import { useEffect, useRef, useState } from "react";

import {
  Bot,
  UserRound,
  MessageSquare,
  ArrowDown,
} from "lucide-react";

import { useCallStore } from "../store/callStore";

import type {
  TranscriptMessage,
} from "../types/call";

function TranscriptBubble({
  message,
  startedAt,
}: {
  message: TranscriptMessage;
  startedAt: number;
}) {
  const assistant = message.role === "assistant";

  const seconds = Math.max(
    0,
    Math.floor(
      (message.timestamp - startedAt) / 1000
    )
  );

  const time =
    String(Math.floor(seconds / 60)).padStart(2, "0") +
    ":" +
    String(seconds % 60).padStart(2, "0");

  return (
    <div className="flex items-start gap-3">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
          assistant
            ? "bg-orange-50 text-orange-600"
            : "bg-neutral-100 text-neutral-600"
        }`}
      >
        {assistant ? (
          <Bot size={17} />
        ) : (
          <UserRound size={16} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="text-[11px] font-semibold">
            {assistant ? "Relay agent" : "Remote party"}
          </span>

          <span className="font-mono text-[10px] text-neutral-400">
            {time}
          </span>
        </div>

        <div
          className={`rounded-xl px-3.5 py-3 text-[13px] leading-relaxed ${
            assistant
              ? "border border-orange-100 bg-orange-50/70"
              : "border border-neutral-100 bg-neutral-50"
          } ${
            !message.isFinal
              ? "italic opacity-70"
              : ""
          }`}
        >
          {message.text}
          {message.interrupted && (
            <div className="mt-2 flex items-center gap-2 border-t border-orange-200 pt-2">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />

              <span className="text-[10px] font-semibold text-orange-700">
                Interrupted by recipient
              </span>
            </div>
          )}

          {!message.isFinal && (
            <span className="ml-1 inline-block h-3 w-0.5 animate-pulse bg-orange-500" />
          )}
        </div>
      </div>
    </div>
  );
}

export default function LiveTranscript() {
  const transcripts = useCallStore(
    (s) => s.transcripts
  );

  const interim = useCallStore(
    (s) => s.interimTranscript
  );

  const session = useCallStore((s) => s.session);
  const activity = useCallStore((s) => s.activity);

  const scrollRef = useRef<HTMLDivElement>(null);

  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop =
        scrollRef.current.scrollHeight;
    }
  }, [transcripts, interim, autoScroll]);

  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-neutral-100 p-5">
        <div className="flex items-center gap-3">
          <MessageSquare
            size={18}
            className="text-orange-500"
          />

          <div>
            <h2 className="text-sm font-semibold">
              Live transcript
            </h2>

            <p className="mt-1 text-[11px] text-neutral-400">
              Interim and final speech recognition
            </p>
          </div>
        </div>

        <span className="font-mono text-[10px] text-neutral-400">
          {transcripts.length} turns
        </span>
      </div>

      <div
        ref={scrollRef}
        onScroll={(e) => {
          const element = e.currentTarget;

          setAutoScroll(
            element.scrollHeight -
              element.scrollTop -
              element.clientHeight <
              60
          );
        }}
        className="h-[420px] space-y-4 overflow-y-auto p-4"
      >
        {transcripts.length === 0 && !interim && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
              <MessageSquare size={24} />
            </div>

            <p className="mt-4 text-sm font-medium">
              Waiting for conversation
            </p>

            <p className="mt-2 max-w-xs text-xs leading-relaxed text-neutral-400">
              Start a simulation to observe streaming
              transcripts and speaker activity.
            </p>
          </div>
        )}

        {transcripts.map((message) => (
          <TranscriptBubble
            key={message.id}
            message={message}
            startedAt={session?.startedAt ?? 0}
          />
        ))}

        {interim && (
          <TranscriptBubble
            message={interim}
            startedAt={session?.startedAt ?? 0}
          />
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-neutral-100 px-5 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              activity === "idle"
                ? "bg-neutral-300"
                : "animate-pulse bg-orange-500"
            }`}
          />

          <span className="text-[11px] capitalize text-neutral-500">
            {activity.replaceAll("_", " ")}
          </span>
        </div>

        <button
          onClick={() => {
            setAutoScroll(true);

            if (scrollRef.current) {
              scrollRef.current.scrollTop =
                scrollRef.current.scrollHeight;
            }
          }}
          className="flex items-center gap-1.5 text-[11px] text-neutral-500 hover:text-orange-600"
        >
          <ArrowDown size={13} />
          Latest
        </button>
      </div>
    </section>
  );
}