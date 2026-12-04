import type {
  BackendCallEvent,
} from "./types";

export interface LatencyStatistics {
  service: string;
  samples: number;
  average: number | null;
  minimum: number | null;
  maximum: number | null;
  p50: number | null;
  p95: number | null;
  latest: number | null;
}

const services = [
  {
    label: "STT",
    processor: "DeepgramSTTService",
  },
  {
    label: "LLM",
    processor: "GoogleLLMService",
  },
  {
    label: "TTS",
    processor: "DeepgramTTSService",
  },
];

function percentile(
  sorted: number[],
  p: number
): number | null {
  if (sorted.length === 0) {
    return null;
  }

  const index = Math.max(
    0,
    Math.ceil(p * sorted.length) - 1
  );

  return Math.round(sorted[index]);
}

export function calculateLiveLatency(
  events: BackendCallEvent[]
): LatencyStatistics[] {
  return services.map((service) => {
    const values = events
      .filter((event) => {
        const seconds = event.payload.seconds;

        return (
          event.event_type === "metric.observed" &&
          event.payload.kind === "TTFBMetricsData" &&
          typeof event.payload.processor === "string" &&
          event.payload.processor.startsWith(
            service.processor
          ) &&
          typeof seconds === "number" &&
          Number.isFinite(seconds) &&
          seconds > 0
        );
      })
      .map(
        (event) =>
          Number(event.payload.seconds) * 1000
      );

    if (values.length === 0) {
      return {
        service: service.label,
        samples: 0,
        average: null,
        minimum: null,
        maximum: null,
        p50: null,
        p95: null,
        latest: null,
      };
    }

    const sorted = [...values].sort(
      (a, b) => a - b
    );

    return {
      service: service.label,
      samples: values.length,

      average: Math.round(
        values.reduce(
          (sum, value) => sum + value,
          0
        ) / values.length
      ),

      minimum: Math.round(sorted[0]),

      maximum: Math.round(
        sorted[sorted.length - 1]
      ),

      p50: percentile(sorted, 0.5),

      p95: percentile(sorted, 0.95),

      latest: Math.round(
        values[values.length - 1]
      ),
    };
  });
}

export function calculateEngineering(
  events: BackendCallEvent[]
) {
  function count(type: string) {
    return events.filter(
      (event) => event.event_type === type
    ).length;
  }

  const classifications = events.filter(
    (event) =>
      event.event_type === "answer.classified"
  );

  const latestClassification =
    classifications[classifications.length - 1];

  const digits = events
    .filter(
      (event) =>
        event.event_type === "dtmf.queued"
    )
    .map((event) => event.payload.digit)
    .filter(
      (digit): digit is string =>
        typeof digit === "string" &&
        /^[0-9*#A-D]$/.test(digit)
    );

  const holdDurations: number[] = [];

  let holdStartedAt: number | null = null;

  for (const event of events) {
    const timestamp = new Date(
      event.created_at
    ).getTime();

    if (!Number.isFinite(timestamp)) {
      continue;
    }

    if (
      event.event_type === "hold.started" &&
      holdStartedAt === null
    ) {
      holdStartedAt = timestamp;
    }

    if (
      event.event_type === "hold.ended" &&
      holdStartedAt !== null
    ) {
      const duration =
        timestamp - holdStartedAt;

      if (duration >= 0) {
        holdDurations.push(duration);
      }

      holdStartedAt = null;
    }
  }

  const confidence =
    latestClassification?.payload.confidence;

  return {
    ivrDetections: count("ivr.detected"),

    dtmfQueued: count("dtmf.queued"),

    dtmfSent: count("dtmf.sent"),

    digits,

    holdStarts: count("hold.started"),

    holdRecoveries: count("hold.ended"),

    matchedHoldPeriods: holdDurations.length,

    totalHoldMs: holdDurations.reduce(
      (sum, value) => sum + value,
      0
    ),

    unmatchedHoldStart:
      holdStartedAt !== null,

    humanDetections: count("human.detected"),

    voicemailDetections:
      count("voicemail.detected"),

    classificationCount:
      classifications.length,

    answerType:
      typeof latestClassification?.payload
        .answer_type === "string"
        ? latestClassification.payload.answer_type
        : null,

    answerConfidence:
      typeof confidence === "number" &&
      Number.isFinite(confidence) &&
      confidence >= 0 &&
      confidence <= 1
        ? confidence
        : null,

    answerReason:
      typeof latestClassification?.payload
        .reason === "string"
        ? latestClassification.payload.reason
        : null,
  };
}