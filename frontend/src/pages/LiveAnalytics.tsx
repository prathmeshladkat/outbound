import { useQuery } from "@tanstack/react-query";

import { useNavigate } from "react-router-dom";

import {
  Phone,
  Activity,
  FileCheck2,
  Voicemail,
  RefreshCw,
  ArrowUpRight,
  Timer,
  BarChart3,
  Database,
  AlertCircle,
} from "lucide-react";

import {
  useDashboardStore,
} from "@/features/dashboard/dashboardStore";

import {
  getBackendAnalytics,
} from "@/features/dashboard/analyticsApi";

import {
  dashboardError,
} from "@/features/dashboard/api";

import {
  formatLabel,
  formatDuration,
} from "@/features/calls/utils/historyAnalytics";

import StatusBadge from
  "@/components/shared/StatusBadge";

function displayMs(value: number | null) {
  return value === null
    ? "—"
    : `${value} ms`;
}

export default function LiveAnalytics({
  variant = "overview",
}: {
  variant?: "overview" | "analytics";
}) {
  const navigate = useNavigate();

  const token = useDashboardStore(
    (s) => s.token
  );

  const authVersion = useDashboardStore(
    (s) => s.authVersion
  );

  const query = useQuery({
    queryKey: [
      "dashboard",
      authVersion,
      "analytics",
    ],

    queryFn: ({ signal }) =>
      getBackendAnalytics(
        token!,
        signal
      ),

    enabled: !!token,
    retry: false,
    refetchInterval: 30000,
  });

  const data = query.data;

  const isOverview =
    variant === "overview";

  const cards = [
    {
      label: "Total calls",
      value: data?.total_calls,
      icon: Phone,
      description: "All persisted sessions",
    },
    {
      label: "Successful follow-ups",
      value: data?.successful_followups,
      icon: FileCheck2,
      description: "Completed with saved result",
    },
    {
      label: "Voicemail skips",
      value: data?.voicemail_skips,
      icon: Voicemail,
      description: "Automatic voicemail outcomes",
    },
    {
      label: "Active records",
      value: data?.active_calls,
      icon: Activity,
      description: "Non-terminal sessions",
    },
  ];

  const outcomes = data
    ? [
        {
          label: "Successful follow-ups",
          value: data.successful_followups,
          color: "bg-orange-500",
        },
        {
          label: "Voicemail skips",
          value: data.voicemail_skips,
          color: "bg-neutral-400",
        },
        {
          label: "Other terminal calls",
          value: data.other_terminal_calls,
          color: "bg-neutral-700",
        },
        {
          label: "Non-terminal records",
          value: data.active_calls,
          color: "bg-amber-400",
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-widest text-orange-600">
            VOICE INTELLIGENCE
          </p>

          <h1 className="mt-2 text-[28px] font-bold tracking-tight">
            {isOverview
              ? "Overview"
              : "Analytics"}
          </h1>

          <p className="mt-1 text-xs text-neutral-500">
            {isOverview
              ? "Backend voice operations at a glance."
              : "Persisted call outcomes and pipeline performance."}
          </p>
        </div>

        <button
          onClick={() => void query.refetch()}
          className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-xs font-medium"
        >
          <RefreshCw
            size={14}
            className={
              query.isFetching
                ? "animate-spin"
                : ""
            }
          />

          Refresh
        </button>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-neutral-200 bg-white p-4">
        <Database
          size={17}
          className="shrink-0 text-orange-500"
        />

        <div>
          <p className="text-xs font-medium">
            Backend database statistics
          </p>

          <p className="mt-1 text-[10px] leading-relaxed text-neutral-500">
            All-time persisted records, including
            controlled test sessions and actual
            telephone calls. These are not
            production performance benchmarks.
          </p>
        </div>
      </div>

      {query.isPending && (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500">
          Loading backend analytics...
        </div>
      )}

      {query.isError && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <AlertCircle
            size={17}
            className="shrink-0"
          />

          {dashboardError(query.error)}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <section
              key={card.label}
              className="rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-neutral-500">
                  {card.label}
                </p>

                <div className="rounded-lg bg-orange-50 p-2">
                  <Icon
                    size={17}
                    className="text-orange-600"
                  />
                </div>
              </div>

              <p className="mt-4 font-mono text-3xl font-semibold">
                {card.value ?? "—"}
              </p>

              <p className="mt-2 text-[10px] text-neutral-500">
                {card.description}
              </p>
            </section>
          );
        })}
      </div>

      {data && (
        <>
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <section className="rounded-xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">
                    Call outcomes
                  </h2>

                  <p className="mt-1 text-[10px] text-neutral-500">
                    Distribution across all records
                  </p>
                </div>

                <BarChart3
                  size={18}
                  className="text-orange-500"
                />
              </div>

              <div className="mt-6 space-y-5">
                {outcomes.map((item) => {
                  const percentage =
                    data.total_calls > 0
                      ? (
                          item.value /
                          data.total_calls
                        ) * 100
                      : 0;

                  return (
                    <div key={item.label}>
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs text-neutral-600">
                          {item.label}
                        </p>

                        <p className="font-mono text-xs font-semibold">
                          {item.value}
                        </p>
                      </div>

                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100">
                        <div
                          className={`h-full rounded-full ${item.color}`}
                          style={{
                            width: `${percentage}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-neutral-100 pt-4">
                <p className="text-[10px] text-neutral-500">
                  Follow-up success rate
                </p>

                <p className="mt-2 font-mono text-2xl font-semibold">
                  {data.followup_success_rate === null
                    ? "—"
                    : `${data.followup_success_rate}%`}
                </p>

                <p className="mt-2 text-[10px] leading-relaxed text-neutral-500">
                  Successful follow-ups divided by
                  all terminal call records.
                  Includes test sessions.
                </p>
              </div>
            </section>

            <section className="rounded-xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">
                    Pipeline performance
                  </h2>

                  <p className="mt-1 text-[10px] text-neutral-500">
                    Aggregated TTFB samples
                  </p>
                </div>

                <Timer
                  size={18}
                  className="text-orange-500"
                />
              </div>

              <div className="mt-5 space-y-3">
                {data.latency.map((item) => (
                  <div
                    key={item.service}
                    className="rounded-xl border border-neutral-200 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold">
                          {item.service}
                        </p>

                        <p className="mt-1 text-[10px] text-neutral-500">
                          {item.samples} samples
                        </p>
                      </div>

                      <p className="font-mono text-xl font-semibold">
                        {displayMs(item.average_ms)}
                      </p>
                    </div>

                    {!isOverview && (
                      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-neutral-100 pt-3">
                        <div>
                          <p className="text-[10px] text-neutral-500">
                            Minimum
                          </p>

                          <p className="mt-1 font-mono text-xs">
                            {displayMs(
                              item.minimum_ms
                            )}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] text-neutral-500">
                            Maximum
                          </p>

                          <p className="mt-1 font-mono text-xs">
                            {displayMs(
                              item.maximum_ms
                            )}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <p className="mt-4 text-[10px] leading-relaxed text-neutral-500">
                Service-level TTFB measurements,
                not end-to-end conversation latency.
              </p>
            </section>
          </div>

          <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 p-5">
              <div>
                <h2 className="text-sm font-semibold">
                  Recent backend calls
                </h2>

                <p className="mt-1 text-[10px] text-neutral-500">
                  Latest five persisted sessions
                </p>
              </div>

              <button
                onClick={() =>
                  navigate("/calls/history")
                }
                className="flex items-center gap-1 text-xs font-medium text-orange-600"
              >
                View history

                <ArrowUpRight size={14} />
              </button>
            </div>

            {data.recent_calls.length === 0 ? (
              <p className="p-8 text-center text-xs text-neutral-500">
                No backend calls recorded.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left">
                  <thead className="bg-neutral-50 text-[10px] text-neutral-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">
                        Claim / Session
                      </th>

                      <th className="px-5 py-3 font-medium">
                        Status
                      </th>

                      <th className="px-5 py-3 font-medium">
                        Outcome
                      </th>

                      <th className="px-5 py-3 font-medium">
                        Duration
                      </th>

                      <th className="px-5 py-3 font-medium">
                        Inspect
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {data.recent_calls.map((call) => (
                      <tr
                        key={call.id}
                        className="border-t border-neutral-100"
                      >
                        <td className="px-5 py-4">
                          <p className="text-xs font-semibold">
                            {call.claim_number ??
                              "Unlinked call"}
                          </p>

                          <p className="mt-1 font-mono text-[10px] text-neutral-500">
                            {call.id.slice(0, 8)}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge
                            status={call.status}
                          />
                        </td>

                        <td className="px-5 py-4 text-xs text-neutral-600">
                          {call.outcome
                            ? formatLabel(
                                call.outcome
                              )
                            : "—"}
                        </td>

                        <td className="px-5 py-4 font-mono text-xs">
                          {call.duration_ms === null
                            ? "—"
                            : formatDuration(
                                call.duration_ms
                              )}
                        </td>

                        <td className="px-5 py-4">
                          <button
                            onClick={() =>
                              navigate(
                                `/calls/live?call_id=${
                                  encodeURIComponent(
                                    call.id
                                  )
                                }`
                              )
                            }
                            aria-label="Inspect call"
                            className="rounded-lg border border-neutral-200 p-2 hover:bg-orange-50"
                          >
                            <ArrowUpRight
                              size={15}
                              className="text-orange-600"
                            />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <p className="text-[10px] text-neutral-500">
        Last successful refresh:{" "}
        {query.dataUpdatedAt
          ? new Date(
              query.dataUpdatedAt
            ).toLocaleTimeString()
          : "—"}
      </p>
    </div>
  );
}