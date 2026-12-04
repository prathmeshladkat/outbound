import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Activity,
  Phone,
  GitBranch,
  PauseCircle,
  UserCheck,
  AudioWaveform,
  Wrench,
  Cpu,
  ChevronDown,
  ChevronRight,
  Search,
  Copy,
  ArrowDown,
} from "lucide-react";

import { toast } from "sonner";

import { useCallStore } from "../store/callStore";

import type {
  EventCategory,
} from "../types/call";

const categoryIcons = {
  call: Phone,
  ivr: GitBranch,
  hold: PauseCircle,
  human: UserCheck,
  voice: AudioWaveform,
  tool: Wrench,
  system: Cpu,
};

const categories: {
  value: EventCategory | "all";
  label: string;
}[] = [
  { value: "all", label: "All" },
  { value: "call", label: "Call" },
  { value: "ivr", label: "IVR" },
  { value: "hold", label: "Hold" },
  { value: "human", label: "Human" },
  { value: "voice", label: "Voice" },
  { value: "tool", label: "Tools" },
  { value: "system", label: "System" },
];

export default function ExecutionTrace() {
  const events = useCallStore((s) => s.events);
  const session = useCallStore((s) => s.session);

  const [category, setCategory] =
    useState<EventCategory | "all">("all");

  const [search, setSearch] = useState("");

  const [expanded, setExpanded] =
    useState<string[]>([]);

  const [autoScroll, setAutoScroll] =
    useState(true);

  const scrollRef =
    useRef<HTMLDivElement>(null);

  const filteredEvents = events.filter(
    (event) => {
      const categoryMatches =
        category === "all" ||
        event.category === category;

      const query = search.trim().toLowerCase();

      const searchable = [
        event.label,
        event.type,
        event.description ?? "",
        JSON.stringify(event.payload ?? {}),
      ]
        .join(" ")
        .toLowerCase();

      return (
        categoryMatches &&
        searchable.includes(query)
      );
    }
  );

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop =
        scrollRef.current.scrollHeight;
    }
  }, [events, autoScroll]);

  function toggleExpanded(id: string) {
    setAutoScroll(false);

    setExpanded((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  }

  async function copyPayload(
    payload: Record<string, unknown>
  ) {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(payload, null, 2)
      );

      toast.success("Event payload copied");
    } catch {
      toast.error("Unable to copy payload");
    }
  }

  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="flex items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <Activity
            size={18}
            className="text-orange-500"
          />

          <div>
            <h2 className="text-sm font-semibold">
              Execution trace
            </h2>

            <p className="mt-1 text-[11px] text-neutral-500">
              Orchestration and tool events
            </p>
          </div>
        </div>

        <span className="font-mono text-[10px] text-neutral-500">
          {filteredEvents.length}/{events.length}
        </span>
      </div>

      <div className="space-y-3 border-b border-neutral-100 px-4 pb-3">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-2.5 text-neutral-400"
          />

          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setAutoScroll(false);
            }}
            placeholder="Search events..."
            aria-label="Search events"
            className="h-9 w-full rounded-lg border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-xs outline-none focus:border-orange-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((item) => (
            <button
              key={item.value}
              onClick={() => {
                setCategory(item.value);
                setAutoScroll(false);
              }}
              aria-pressed={
                category === item.value
              }
              className={`rounded-md border px-2.5 py-1.5 text-[10px] font-medium transition-colors ${
                category === item.value
                  ? "border-orange-200 bg-orange-50 text-orange-700"
                  : "border-neutral-200 text-neutral-500 hover:bg-neutral-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={(e) => {
          const element = e.currentTarget;

          setAutoScroll(
            element.scrollHeight -
              element.scrollTop -
              element.clientHeight <
              40
          );
        }}
        className="h-[360px] overflow-y-auto p-4"
      >
        {filteredEvents.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Activity
              size={28}
              className="text-neutral-300"
            />

            <p className="mt-4 text-sm font-medium">
              {events.length
                ? "No matching events"
                : "No events yet"}
            </p>

            <p className="mt-2 text-xs text-neutral-500">
              {events.length
                ? "Try another filter or search."
                : "Start a call simulation."}
            </p>
          </div>
        ) : (
          <div>
            {filteredEvents.map((event, index) => {
              const Icon =
                categoryIcons[event.category];

              const isExpanded =
                expanded.includes(event.id);

              const elapsed = Math.max(
                0,
                (event.timestamp -
                  (session?.startedAt ??
                    event.timestamp)) /
                  1000
              );

              const payload = {
                event_type: event.type,
                category: event.category,
                timestamp: new Date(
                  event.timestamp
                ).toISOString(),
                ...event.payload,
              };

              return (
                <div
                  key={event.id}
                  className="relative flex gap-3 pb-5 last:pb-0"
                >
                  {index !==
                    filteredEvents.length - 1 && (
                    <div className="absolute bottom-0 left-[15px] top-8 w-px bg-neutral-200" />
                  )}

                  <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-orange-100 bg-orange-50 text-orange-600">
                    <Icon size={15} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <button
                      onClick={() =>
                        toggleExpanded(event.id)
                      }
                      aria-expanded={isExpanded}
                      className="flex w-full items-start justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-xs font-semibold">
                          {event.label}
                        </p>

                        <p className="mt-1 break-all font-mono text-[10px] text-neutral-500">
                          {event.type}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <span className="font-mono text-[10px] text-neutral-500">
                          +{elapsed.toFixed(2)}s
                        </span>

                        {isExpanded ? (
                          <ChevronDown
                            size={13}
                            className="text-neutral-400"
                          />
                        ) : (
                          <ChevronRight
                            size={13}
                            className="text-neutral-400"
                          />
                        )}
                      </div>
                    </button>

                    {event.description && (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
                        {event.description}
                      </p>
                    )}

                    {isExpanded && (
                      <div className="mt-3 overflow-hidden rounded-lg bg-[#141414]">
                        <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
                          <span className="font-mono text-[9px] tracking-widest text-orange-400">
                            EVENT PAYLOAD
                          </span>

                          <button
                            onClick={() =>
                              void copyPayload(
                                payload
                              )
                            }
                            aria-label="Copy event payload"
                            className="text-neutral-400 hover:text-white"
                          >
                            <Copy size={13} />
                          </button>
                        </div>

                        <pre className="max-h-64 overflow-auto p-3 font-mono text-[10px] leading-relaxed text-neutral-300">
                          {JSON.stringify(
                            payload,
                            null,
                            2
                          )}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-neutral-100 px-4 py-3">
        <span className="text-[10px] text-neutral-500">
          Synthetic events
        </span>

        <button
          onClick={() => {
            setAutoScroll(true);

            if (scrollRef.current) {
              scrollRef.current.scrollTop =
                scrollRef.current.scrollHeight;
            }
          }}
          className="flex items-center gap-1 text-[11px] text-neutral-500 hover:text-orange-600"
        >
          <ArrowDown size={13} />
          Latest
        </button>
      </div>
    </section>
  );
}