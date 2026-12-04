import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

import {
  Target,
  CircleCheck,
  Clock,
  ShieldCheck,
  GitBranch,
  PauseCircle,
  AudioWaveform,
  ShieldX,
  FlaskConical,
} from "lucide-react";

import { useHistoryStore } from
  "@/features/calls/store/historyStore";

import {
  calculateAnalytics,
  formatDuration,
} from "@/features/calls/utils/historyAnalytics";

export default function Analytics() {
  const records = useHistoryStore(
    (state) => state.records
  );

  const data = calculateAnalytics(records);

  const stats = [
    {
      label: "Claim follow-up success",
      value: data.totalCalls
        ? `${data.followupSuccessRate.toFixed(1)}%`
        : "—",
      description: `${data.successfulFollowups} confirmed follow-ups`,
      icon: Target,
    },
    {
      label: "Call completion rate",
      value: data.totalCalls
        ? `${data.completionRate.toFixed(1)}%`
        : "—",
      description: `${data.completedCalls} completed calls`,
      icon: CircleCheck,
    },
    {
      label: "Average call duration",
      value: data.totalCalls
        ? formatDuration(data.averageDuration)
        : "—",
      description: "All recorded terminal calls",
      icon: Clock,
    },
    {
      label: "Tool acceptance rate",
      value:
        data.successfulTools + data.rejectedTools
          ? `${data.toolAcceptanceRate.toFixed(1)}%`
          : "—",
      description: `${data.successfulTools} accepted · ${data.rejectedTools} rejected`,
      icon: ShieldCheck,
    },
  ];

  const outcomes = [
    {
      name: "Claim saved",
      value: data.successfulFollowups,
      color: "#F97316",
    },
    {
      name: "Voicemail skipped",
      value: data.voicemailCalls,
      color: "#262626",
    },
    {
      name: "Operator cancelled",
      value: data.cancelledCalls,
      color: "#A3A3A3",
    },
    {
      name: "Other outcomes",
      value: data.otherCalls,
      color: "#D4D4D4",
    },
  ];

  const engineering = [
    {
      label: "DTMF events",
      value: data.dtmfEvents,
      icon: GitBranch,
    },
    {
      label: "Hold recoveries",
      value: data.holdRecoveries,
      icon: PauseCircle,
    },
    {
      label: "Interruptions",
      value: data.interruptions,
      icon: AudioWaveform,
    },
    {
      label: "Rejected tool calls",
      value: data.rejectedTools,
      icon: ShieldX,
    },
  ];

  const toolDistribution = [
    {
      name: "Accepted",
      count: data.successfulTools,
    },
    {
      name: "Rejected",
      count: data.rejectedTools,
    },
    {
      name: "Unknown",
      count: data.unknownTools,
    },
  ];

  const services = {
    stt: "Deepgram STT",
    llm: "Gemini LLM",
    tts: "Deepgram TTS",
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[10px] font-semibold tracking-widest text-orange-600">
          PERFORMANCE INTELLIGENCE
        </p>

        <h1 className="mt-2 text-[28px] font-bold tracking-tight">
          Call analytics
        </h1>

        <p className="mt-1 text-xs text-neutral-500">
          Operational outcomes and voice pipeline performance.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-orange-100 bg-orange-50/50 px-4 py-3 text-xs text-orange-800">
        <FlaskConical
          size={15}
          className="shrink-0"
        />

        Calculated from {records.length} recorded
        simulations. These are not production
        performance measurements.
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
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

              <p className="mt-2 text-2xl font-bold tracking-tight">
                {item.value}
              </p>

              <p className="mt-2 text-[11px] text-neutral-500">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-5">
          <h2 className="text-sm font-semibold">
            Call outcome distribution
          </h2>

          <p className="mt-1 text-[11px] text-neutral-500">
            Across retained historical sessions
          </p>

          {data.totalCalls > 0 ? (
            <div className="relative mt-3 h-[240px]">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <PieChart>
                  <Pie
                    data={outcomes}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {outcomes.map((item) => (
                      <Cell
                        key={item.name}
                        fill={item.color}
                      />
                    ))}
                  </Pie>

                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-3xl font-bold">
                  {data.totalCalls}
                </p>

                <p className="text-[11px] text-neutral-500">
                  Total calls
                </p>
              </div>
            </div>
          ) : (
            <div className="flex h-[240px] items-center justify-center text-xs text-neutral-400">
              No recorded sessions
            </div>
          )}

          <div className="space-y-3">
            {outcomes.map((item) => (
              <div
                key={item.name}
                className="flex items-center gap-3"
              >
                <span
                  className="h-2.5 w-2.5 rounded-sm"
                  style={{
                    backgroundColor: item.color,
                  }}
                />

                <span className="flex-1 text-xs text-neutral-600">
                  {item.name}
                </span>

                <span className="font-mono text-xs font-semibold">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-[#111111] p-6 text-white">
          <h2 className="text-sm font-semibold">
            Pipeline performance
          </h2>

          <p className="mt-2 text-xs text-neutral-400">
            Average simulated service latency
          </p>

          <div className="mt-8 space-y-8">
            {data.latency.map((item) => (
              <div key={item.service}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium">
                      {services[item.service]}
                    </p>

                    <p className="mt-1 text-[10px] text-neutral-500">
                      {item.samples} samples
                    </p>
                  </div>

                  <span className="font-mono text-lg font-semibold">
                    {item.samples
                      ? `${item.average} ms`
                      : "—"}
                  </span>
                </div>

                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-orange-500"
                    style={{
                      width: `${Math.min(
                        (item.average / 1500) * 100,
                        100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="mt-8 border-t border-white/10 pt-4 text-[11px] leading-relaxed text-neutral-400">
            Service averages are calculated from
            synthetic latency samples, not measured
            end-to-end conversation latency.
          </p>
        </section>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {engineering.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-neutral-200 bg-white p-5"
            >
              <Icon
                size={21}
                className="text-orange-500"
              />

              <p className="mt-4 text-xs text-neutral-500">
                {item.label}
              </p>

              <p className="mt-2 font-mono text-2xl font-semibold">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-sm font-semibold">
          Tool execution outcomes
        </h2>

        <p className="mt-1 text-[11px] text-neutral-500">
          {data.totalTools} recorded function invocations
        </p>

        <div className="mt-5 h-[250px]">
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <BarChart data={toolDistribution}>
              <CartesianGrid
                vertical={false}
                stroke="#EEEEEE"
                strokeDasharray="4 4"
              />

              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11 }}
              />

              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11 }}
              />

              <Tooltip />

              <Bar
                dataKey="count"
                name="Invocations"
                maxBarSize={70}
                radius={[5, 5, 0, 0]}
              >
                <Cell fill="#16A34A" />
                <Cell fill="#DC2626" />
                <Cell fill="#A3A3A3" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}