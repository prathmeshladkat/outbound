import type {
  HistoricalCall,
} from "../store/historyStore";

export function formatDuration(ms: number) {
  const seconds = Math.max(
    0,
    Math.floor(ms / 1000)
  );

  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remaining
  ).padStart(2, "0")}`;
}

export function callDuration(record: HistoricalCall) {
  return Math.max(
    0,
    (record.session.endedAt ??
      record.session.startedAt) -
      record.session.startedAt
  );
}

export function formatLabel(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) =>
      char.toUpperCase()
    );
}

export function scenarioLabel(scenario: string) {
  const labels: Record<string, string> = {
    normal: "Direct human",
    nested_ivr: "Nested IVR",
    voicemail: "Voicemail",
    advanced: "Full engineering demo",
    full_demo: "Full engineering demo",
  };

  return labels[scenario] ?? formatLabel(scenario);
}

export function percentage(
  numerator: number,
  denominator: number
) {
  return denominator > 0
    ? (numerator / denominator) * 100
    : 0;
}

export function calculateAnalytics(
  records: HistoricalCall[]
) {
  const totalCalls = records.length;

  const completedCalls = records.filter(
    (record) =>
      record.session.status === "completed"
  ).length;

  const successfulFollowups = records.filter(
    (record) =>
      record.session.status === "completed" &&
      record.session.outcome ===
        "claim_followup_completed" &&
      record.claimResult?.confirmed === true
  ).length;

  const voicemailCalls = records.filter(
    (record) =>
      record.session.outcome === "skip_voicemail"
  ).length;

  const cancelledCalls = records.filter(
    (record) =>
      record.session.outcome === "operator_cancelled"
  ).length;

  const events = records.flatMap(
    (record) => record.events
  );

  const metrics = records.flatMap(
    (record) => record.metrics
  );

  const toolEvents = events.filter(
    (event) => event.type === "simulation.tool"
  );

  const successfulTools = toolEvents.filter(
    (event) => {
      const result = event.payload?.result as
        | { ok?: boolean }
        | undefined;

      return result?.ok === true;
    }
  ).length;

  const rejectedTools = toolEvents.filter(
    (event) => {
      const result = event.payload?.result as
        | { ok?: boolean }
        | undefined;

      return result?.ok === false;
    }
  ).length;

  const averageDuration =
    totalCalls > 0
      ? records.reduce(
          (sum, record) =>
            sum + callDuration(record),
          0
        ) / totalCalls
      : 0;

  const latency = (
    ["stt", "llm", "tts"] as const
  ).map((service) => {
    const samples = metrics.filter(
      (metric) => metric.service === service
    );

    return {
      service,
      samples: samples.length,
      average:
        samples.length > 0
          ? Math.round(
              samples.reduce(
                (sum, metric) =>
                  sum + metric.value,
                0
              ) / samples.length
            )
          : 0,
    };
  });

  const countEvents = (type: string) =>
    events.filter(
      (event) => event.type === type
    ).length;

  return {
    totalCalls,
    completedCalls,
    successfulFollowups,
    voicemailCalls,
    cancelledCalls,

    otherCalls:
      totalCalls -
      successfulFollowups -
      voicemailCalls -
      cancelledCalls,

    completionRate: percentage(
      completedCalls,
      totalCalls
    ),

    followupSuccessRate: percentage(
      successfulFollowups,
      totalCalls
    ),

    averageDuration,

    totalTools: toolEvents.length,
    successfulTools,
    rejectedTools,

    unknownTools:
      toolEvents.length -
      successfulTools -
      rejectedTools,

    toolAcceptanceRate: percentage(
      successfulTools,
      successfulTools + rejectedTools
    ),

    dtmfEvents: countEvents("dtmf.queued"),
    holdRecoveries: countEvents("hold.ended"),
    interruptions: countEvents("simulation.barge_in"),

    latency,
  };
}