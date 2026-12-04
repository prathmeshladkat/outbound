import {
  ArrowUpRight,
  ArrowRight,
  AudioWaveform,
  Phone,
  PhoneOutgoing,
  CircleCheck,
  Target,
  Clock3,
  Activity,
  ShieldCheck,
  Check,
  CalendarDays,
  Cpu,
  FlaskConical,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import StatusBadge from "@/components/shared/StatusBadge";

import { agentCapabilities } from "@/mocks/data";

import { useHistoryStore } from
  "@/features/calls/store/historyStore";

import {
  calculateAnalytics,
  callDuration,
  formatDuration,
  formatLabel,
} from "@/features/calls/utils/historyAnalytics";

interface MetricCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  description: string;
}

function MetricCard({
  label,
  value,
  icon: Icon,
  description,
}: MetricCardProps) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5 transition-shadow hover:shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
          <Icon size={19} strokeWidth={1.8} />
        </div>

        <ArrowUpRight
          size={15}
          className="text-neutral-300"
        />
      </div>

      <p className="mt-5 text-[13px] font-medium text-neutral-500">
        {label}
      </p>

      <p className="mt-1 text-[29px] font-bold tracking-[-1.2px] text-neutral-900">
        {value}
      </p>

      <p className="mt-2 text-[11px] text-neutral-400">
        {description}
      </p>
    </div>
  );
}

function DecorativeWaveform() {
  const bars = Array.from({ length: 100 }, (_, index) => {
    const height =
      5 +
      Math.abs(
        Math.sin(index * 0.76) * Math.cos(index * 0.13)
      ) *
        65;

    return height;
  });

  return (
    <svg
      viewBox="0 0 500 90"
      className="h-full w-full"
      aria-hidden="true"
    >
      {bars.map((height, index) => (
        <rect
          key={index}
          x={index * 5}
          y={45 - height / 2}
          width={2.8}
          height={height}
          rx={1.4}
          fill={index < 55 ? "#F97316" : "#404040"}
          opacity={0.65 + (index % 4) * 0.1}
        />
      ))}
    </svg>
  );
}

function AgentPanel() {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-[#111111] p-6 text-white sm:p-8">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500">
              <AudioWaveform size={22} />
            </div>

            <div>
              <p className="font-mono text-[10px] tracking-[2px] text-orange-400">
                VOICE AGENT / 01
              </p>

              <p className="mt-1 text-xs text-neutral-400">
                Insurance claim follow-up
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <span className="h-2 w-2 rounded-full bg-orange-500" />

            <span className="text-[11px] text-neutral-300">
              Simulation ready
            </span>
          </div>
        </div>

        <div className="mt-8 grid items-center gap-6 xl:grid-cols-[1.2fr_1fr]">
          <div>
            <h2 className="max-w-xl text-[30px] font-semibold leading-[1.2] tracking-[-1.2px] sm:text-[36px]">
              Automate the next
              <br />
              <span className="text-orange-500">
                claim follow-up.
              </span>
            </h2>

            <p className="mt-4 max-w-lg text-[13px] leading-relaxed text-neutral-400">
              Navigate payer IVRs, communicate with
              representatives and capture structured claim
              outcomes through a real-time voice pipeline.
            </p>

            <Link
              to="/calls/live"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-orange-500 px-5 py-3 text-[13px] font-semibold text-white transition-colors hover:bg-orange-600"
            >
              <PhoneOutgoing size={17} />
              Open call monitor
              <ArrowRight size={16} className="ml-2" />
            </Link>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-widest text-neutral-500">
                VOICE PIPELINE
              </span>

              <span className="text-[10px] text-neutral-500">
                Illustration
              </span>
            </div>

            <div className="my-5 h-24">
              <DecorativeWaveform />
            </div>

            <div className="grid grid-cols-3 divide-x divide-white/10">
              {["Listen", "Reason", "Respond"].map(
                (stage, index) => (
                  <div
                    key={stage}
                    className="px-2 text-center"
                  >
                    <p className="font-mono text-[10px] text-orange-400">
                      0{index + 1}
                    </p>
                    <p className="mt-1 text-xs text-neutral-300">
                      {stage}
                    </p>
                  </div>
                )
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-white/10 pt-5">
          {[
            "Exotel PSTN",
            "Pipecat",
            "Deepgram",
            "Gemini",
          ].map((technology) => (
            <span
              key={technology}
              className="flex items-center gap-2 text-[11px] text-neutral-400"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500/70" />
              {technology}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function ActivityChart() {
  const records = useHistoryStore(
    (state) => state.records
  );

  const callActivity = Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date();

      date.setDate(
        date.getDate() - (6 - index)
      );

      const start = new Date(date);
      start.setHours(0, 0, 0, 0);

      const end = new Date(start);
      end.setDate(end.getDate() + 1);

      const dailyRecords = records.filter(
        (record) =>
          record.session.startedAt >=
            start.getTime() &&
          record.session.startedAt <
            end.getTime()
      );

      const completed = dailyRecords.filter(
        (record) =>
          record.session.status === "completed"
      ).length;

      return {
        day: date.toLocaleDateString(
          "en-US",
          { weekday: "short" }
        ),
        completed,
        unsuccessful:
          dailyRecords.length - completed,
      };
    }
  );
  return (
    <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold">
            Call activity
          </h3>

          <p className="mt-1 text-xs text-neutral-400">
            Outbound call volume over the last 7 days
          </p>
        </div>

        <div className="flex gap-3 text-[11px] text-neutral-500">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-orange-500" />
            Completed
          </span>

          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-neutral-300" />
            Other
          </span>
        </div>
      </div>

      <div className="mt-7 h-[245px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={callActivity}
            barGap={4}
            margin={{
              top: 10,
              right: 0,
              bottom: 0,
              left: -25,
            }}
          >
            <CartesianGrid
              vertical={false}
              stroke="#EEEEEE"
              strokeDasharray="4 4"
            />

            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              tick={{
                fontSize: 11,
                fill: "#A3A3A3",
              }}
              tickMargin={12}
            />

            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              tick={{
                fontSize: 11,
                fill: "#A3A3A3",
              }}
            />

            <Tooltip
              cursor={{ fill: "#FAFAFA" }}
              contentStyle={{
                borderRadius: 10,
                border: "1px solid #E5E5E5",
                fontSize: 12,
                boxShadow: "0 4px 12px #00000008",
              }}
            />

            <Bar
              dataKey="completed"
              name="Completed"
              fill="#F97316"
              radius={[4, 4, 0, 0]}
              maxBarSize={30}
            />

            <Bar
              dataKey="unsuccessful"
              name="Other outcomes"
              fill="#D4D4D4"
              radius={[4, 4, 0, 0]}
              maxBarSize={14}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function PipelinePerformance() {
  const records = useHistoryStore(
    (state) => state.records
  );

  const analytics = calculateAnalytics(records);

  const pipelineMetrics = [
    {
      abbreviation: "STT",
      name: "Speech to text",
      provider: "Deepgram Nova-3",
      latency: analytics.latency[0].average,
      samples: analytics.latency[0].samples,
    },
    {
      abbreviation: "LLM",
      name: "Language model",
      provider: "Google Gemini",
      latency: analytics.latency[1].average,
      samples: analytics.latency[1].samples,
    },
    {
      abbreviation: "TTS",
      name: "Text to speech",
      provider: "Deepgram",
      latency: analytics.latency[2].average,
      samples: analytics.latency[2].samples,
    },
  ];
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-[15px] font-semibold">
            Pipeline performance
          </h3>

          <p className="mt-1 text-xs text-neutral-400">
            Average time to first byte
          </p>
        </div>

        <Activity
          size={19}
          className="text-orange-500"
        />
      </div>

      <div className="mt-7 space-y-6">
        {pipelineMetrics.map((metric) => (
          <div key={metric.abbreviation}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 font-mono text-[10px] font-semibold">
                  {metric.abbreviation}
                </div>

                <div>
                  <p className="text-xs font-semibold">
                    {metric.name}
                  </p>

                  <p className="mt-1 text-[11px] text-neutral-400">
                    {metric.provider}
                  </p>
                </div>
              </div>

              <span className="whitespace-nowrap font-mono text-sm font-semibold">
                {metric.samples ? metric.latency : "—"}
                <span className="ml-1 text-[10px] font-normal text-neutral-400">
                  ms
                </span>
              </span>
            </div>

            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full bg-orange-500"
                style={{
                  width: `${Math.min(
                    (metric.latency / 1500) * 100,
                    100
                  )}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 border-t border-neutral-100 pt-4">
        <p className="text-[11px] leading-relaxed text-neutral-400">
          Individual simulated service latency averages.
          Not measured end-to-end conversation latency.
        </p>
      </div>
    </section>
  );
}

function RecentCalls() {
  const records = useHistoryStore(
    (state) => state.records
  );

  const recentCalls = records
    .slice(0, 5)
    .map((record) => ({
      id: record.session.id.slice(0, 8),
      claim: record.session.claimNumber,
      status: record.session.status,
      outcome: formatLabel(
        record.session.outcome ?? "unknown"
      ),
      duration: formatDuration(
        callDuration(record)
      ),
      time: new Date(
        record.session.startedAt
      ).toLocaleString(),
    }));
  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="flex items-center justify-between gap-3 p-5 sm:p-6">
        <div>
          <h3 className="text-[15px] font-semibold">
            Recent calls
          </h3>

          <p className="mt-1 text-xs text-neutral-400">
            Latest outbound claim follow-ups
          </p>
        </div>

        <Link
          to="/calls/history"
          className="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-orange-600 hover:text-orange-700"
        >
          View all
          <ArrowRight size={14} />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-left">
          <thead className="border-y border-neutral-100 bg-neutral-50">
            <tr>
              {[
                "Call / Claim",
                "Status",
                "Outcome",
                "Duration",
                "Time",
              ].map((heading) => (
                <th
                  key={heading}
                  className="px-5 py-3 text-[11px] font-medium text-neutral-500"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {recentCalls.map((call) => (
              <tr
                key={call.id}
                className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50"
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-500">
                      <Phone size={14} />
                    </div>

                    <div>
                      <p className="text-xs font-semibold">
                        {call.claim}
                      </p>

                      <p className="mt-1 font-mono text-[10px] text-neutral-400">
                        {call.id}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-5 py-4">
                  <StatusBadge status={call.status} />
                </td>

                <td className="px-5 py-4 text-xs text-neutral-600">
                  {call.outcome}
                </td>

                <td className="px-5 py-4 font-mono text-xs">
                  {call.duration}
                </td>

                <td className="px-5 py-4 text-[11px] text-neutral-400">
                  {call.time}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {recentCalls.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-xs text-neutral-500">
              No recorded calls yet.
            </p>

            <Link
              to="/calls/live"
              className="mt-3 inline-block text-xs font-semibold text-orange-600"
            >
              Start your first simulation
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

function AgentCapabilities() {
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
          <Cpu size={20} />
        </div>

        <div>
          <h3 className="text-[15px] font-semibold">
            Agent capabilities
          </h3>

          <p className="mt-1 text-xs text-neutral-400">
            Configured engineering features
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {agentCapabilities.map((capability) => (
          <div
            key={capability.name}
            className="flex items-center justify-between gap-3"
          >
            <span className="text-xs text-neutral-600">
              {capability.name}
            </span>

            {capability.enabled && (
              <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-600">
                <Check size={12} strokeWidth={2.5} />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-start gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
        <ShieldCheck
          size={17}
          className="shrink-0 text-neutral-500"
        />

        <p className="text-[11px] leading-relaxed text-neutral-500">
          Demo authorization and structured confirmation
          protect claim tool execution. Final live
          validation is pending.
        </p>
      </div>
    </section>
  );
}

export default function Overview() {
  const records = useHistoryStore(
  (state) => state.records
);

const periodStart = new Date();

periodStart.setDate(
  periodStart.getDate() - 6
);

periodStart.setHours(0, 0, 0, 0);

const periodRecords = records.filter(
  (record) =>
    record.session.startedAt >=
    periodStart.getTime()
);

const analytics = calculateAnalytics(
  periodRecords
);

const overviewMetrics = {
  totalCalls: analytics.totalCalls,

  completedCalls: analytics.completedCalls,

  successRate: analytics.followupSuccessRate,

  averageDuration: analytics.totalCalls
    ? formatDuration(analytics.averageDuration)
    : "—",
};
  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />

            <span className="text-[10px] font-semibold tracking-[1.5px] text-neutral-400">
              OPERATIONS WORKSPACE
            </span>
          </div>

          <h1 className="text-[28px] font-bold tracking-[-1px] sm:text-[32px]">
            Operations overview
          </h1>

          <p className="mt-1.5 text-[13px] text-neutral-500">
            Monitor your voice agent, call activity and
            insurance claim outcomes.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-600">
          <CalendarDays size={15} />
          Last 7 days
        </div>
      </div>

      {/* Mock data notice */}
      <div className="flex items-center gap-2 rounded-lg border border-orange-100 bg-orange-50/60 px-4 py-3 text-xs text-orange-800">
        <FlaskConical size={15} className="shrink-0" />

        Overview statistics are calculated from
        recorded frontend simulations. KPI cards and
        activity cover the last 7 calendar days.
        Recent calls and pipeline averages use
        retained history. Live backend integration
        is not enabled.
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-5">
        <MetricCard
          label="Total calls"
          value={overviewMetrics.totalCalls}
          icon={Phone}
          description="Outbound calls in this period"
        />

        <MetricCard
          label="Completed calls"
          value={overviewMetrics.completedCalls}
          icon={CircleCheck}
          description="Calls reaching completed status"
        />

        <MetricCard
  label="Follow-up success"
  value={
    analytics.totalCalls
      ? `${overviewMetrics.successRate.toFixed(1)}%`
      : "—"
  }
  icon={Target}
  description="Confirmed follow-ups / total calls"
/>

        <MetricCard
          label="Average duration"
          value={overviewMetrics.averageDuration}
          icon={Clock3}
          description="Across outbound calls"
        />
      </div>

      {/* Agent control */}
      <AgentPanel />

      {/* Analytics */}
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <ActivityChart />
        <PipelinePerformance />
      </div>

      {/* Recent activity */}
      <div className="grid items-start gap-5 2xl:grid-cols-[1.8fr_1fr]">
        <RecentCalls />
        <AgentCapabilities />
      </div>
    </div>
  );
}