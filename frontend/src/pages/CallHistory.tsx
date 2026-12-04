import { useState } from "react";
import { Link } from "react-router-dom";

import {
  PhoneOutgoing,
  Search,
  History,
  Phone,
  Clock,
  CircleCheck,
  ChevronRight,
  FlaskConical,
  Trash2,
} from "lucide-react";

import { toast } from "sonner";

import StatusBadge from
  "@/components/shared/StatusBadge";

import HistoryInspector from
  "@/features/calls/components/HistoryInspector";

import { useHistoryStore } from
  "@/features/calls/store/historyStore";

import {
  calculateAnalytics,
  callDuration,
  formatDuration,
  formatLabel,
  scenarioLabel,
} from "@/features/calls/utils/historyAnalytics";

export default function CallHistory() {
  const records = useHistoryStore(
    (state) => state.records
  );

  const clearHistory = useHistoryStore(
    (state) => state.clearHistory
  );

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [confirmClear, setConfirmClear] =
    useState(false);

  const analytics = calculateAnalytics(records);

  const filtered = records.filter((record) => {
    const { session } = record;

    const searchable = [
      session.id,
      session.claimNumber,
      session.payer,
      session.outcome,
      scenarioLabel(session.scenario),
    ]
      .join(" ")
      .toLowerCase();

    return (
      searchable.includes(
        search.trim().toLowerCase()
      ) &&
      (
        filter === "all" ||
        session.outcome === filter
      )
    );
  });

  const selected = records.find(
    (record) =>
      record.session.id === selectedId
  );

  const outcomes = Array.from(
    new Set(
      records
        .map((record) => record.session.outcome)
        .filter(
          (value): value is string =>
            typeof value === "string"
        )
    )
  );

  const stats = [
    {
      label: "Recorded calls",
      value: analytics.totalCalls,
      icon: Phone,
    },
    {
      label: "Completed calls",
      value: analytics.completedCalls,
      icon: CircleCheck,
    },
    {
      label: "Average duration",
      value: analytics.totalCalls
        ? formatDuration(
            analytics.averageDuration
          )
        : "—",
      icon: Clock,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold tracking-widest text-orange-600">
            VOICE OPERATIONS
          </p>

          <h1 className="mt-2 text-[28px] font-bold tracking-tight">
            Call history
          </h1>

          <p className="mt-1 text-xs text-neutral-500">
            Review previous conversations and outcomes.
          </p>
        </div>

        <Link
          to="/calls/live"
          className="flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-semibold text-white hover:bg-neutral-800"
        >
          <PhoneOutgoing size={15} />
          New call
        </Link>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-orange-100 bg-orange-50/50 px-4 py-3 text-xs text-orange-800">
        <FlaskConical
          size={15}
          className="shrink-0"
        />

        Synthetic sessions stored locally in this
        browser. Latest 100 terminal calls retained.
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                <Icon size={20} />
              </div>

              <p className="mt-4 text-xs text-neutral-500">
                {item.label}
              </p>

              <p className="mt-2 text-2xl font-bold">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      <section className="min-w-0 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="text-sm font-semibold">
              Recorded sessions
            </h2>

            <p className="mt-1 text-[11px] text-neutral-500">
              {filtered.length} of {records.length} calls
            </p>
          </div>

          <button
            disabled={!records.length}
            onClick={() => setConfirmClear(true)}
            className="flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-[11px] text-neutral-500 hover:border-red-200 hover:text-red-600 disabled:opacity-40"
          >
            <Trash2 size={13} />
            Clear demo history
          </button>
        </div>

        {confirmClear && (
          <div className="mx-5 mb-4 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-xs font-medium text-red-800">
              Delete all recorded simulations and
              retained claim results?
            </p>

            <p className="mt-2 text-[11px] text-red-700">
              This does not stop or modify an active call.
            </p>

            <div className="mt-3 flex gap-2">
              <button
                onClick={() => {
                  clearHistory();
                  setSelectedId(null);
                  setConfirmClear(false);

                  toast.success(
                    "Demo history cleared"
                  );
                }}
                className="rounded-md bg-red-600 px-3 py-2 text-xs text-white"
              >
                Delete history
              </button>

              <button
                onClick={() =>
                  setConfirmClear(false)
                }
                className="rounded-md border border-red-200 bg-white px-3 py-2 text-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3 border-b border-neutral-100 px-5 pb-4">
          <div className="relative min-w-[180px] flex-1">
            <Search
              size={15}
              className="absolute left-3 top-3 text-neutral-400"
            />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search calls..."
              aria-label="Search historical calls"
              className="h-10 w-full rounded-lg border border-neutral-200 pl-9 pr-3 text-xs outline-none focus:border-orange-500"
            />
          </div>

          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value)
            }
            aria-label="Filter call outcomes"
            className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-xs outline-none focus:border-orange-500"
          >
            <option value="all">
              All outcomes
            </option>

            {outcomes.map((outcome) => (
              <option
                key={outcome}
                value={outcome}
              >
                {formatLabel(outcome)}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-neutral-50 text-[10px] uppercase tracking-wide text-neutral-500">
              <tr>
                {[
                  "Scenario / Claim",
                  "Status",
                  "Outcome",
                  "Duration",
                  "Started",
                  "",
                ].map((label, index) => (
                  <th
                    key={index}
                    className="px-4 py-3"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filtered.map((record) => {
                const { session } = record;

                return (
                  <tr
                    key={session.id}
                    className={`border-t border-neutral-100 ${
                      selectedId === session.id
                        ? "bg-orange-50/60"
                        : "hover:bg-neutral-50"
                    }`}
                  >
                    <td className="px-4 py-4">
                      <button
                        onClick={() =>
                          setSelectedId(session.id)
                        }
                        className="text-left"
                      >
                        <p className="text-xs font-semibold hover:text-orange-600">
                          {scenarioLabel(
                            session.scenario
                          )}
                        </p>

                        <p className="mt-1 font-mono text-[10px] text-neutral-500">
                          {session.claimNumber}
                        </p>
                      </button>
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge
                        status={session.status}
                      />
                    </td>

                    <td className="px-4 py-4 text-xs text-neutral-600">
                      {formatLabel(
                        session.outcome ?? "unknown"
                      )}
                    </td>

                    <td className="px-4 py-4 font-mono text-xs">
                      {formatDuration(
                        callDuration(record)
                      )}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-[11px] text-neutral-500">
                      {new Date(
                        session.startedAt
                      ).toLocaleString()}
                    </td>

                    <td className="px-4 py-4">
                      <button
                        onClick={() =>
                          setSelectedId(session.id)
                        }
                        aria-label="Inspect session"
                        className="rounded-md p-2 text-neutral-400 hover:bg-orange-100 hover:text-orange-600"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <History
              size={32}
              className="text-neutral-300"
            />

            <p className="mt-4 text-sm font-semibold">
              {records.length
                ? "No matching calls"
                : "No recorded calls yet"}
            </p>

            <p className="mt-2 text-xs text-neutral-500">
              {records.length
                ? "Try changing your search or filter."
                : "Complete a simulation to create your first historical session."}
            </p>

            {!records.length && (
              <Link
                to="/calls/live"
                className="mt-4 text-xs font-semibold text-orange-600"
              >
                Open call monitor
              </Link>
            )}
          </div>
        )}
      </section>

      {selected && (
        <HistoryInspector
          key={selected.session.id}
          record={selected}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}