import { useCallStore } from
  "@/features/calls/store/callStore";

import {
  terminalStatuses,
  type CallConfig,
  type CallEvent,
  type TranscriptRole,
} from "@/features/calls/types/call";

let activeController: AbortController | null = null;

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    signal.addEventListener("abort", onAbort, {
      once: true,
    });
  });
}

function event(
  type: string,
  label: string,
  category: CallEvent["category"],
  description?: string,
  payload: Record<string, unknown> = {}
) {
  useCallStore.getState().addEvent({
    id: crypto.randomUUID(),
    type,
    label,
    category,
    description,
    timestamp: Date.now(),
    payload: {
      ...payload,
      simulated: true,
    },
  });
}

function metric(
  service: "stt" | "llm" | "tts",
  value: number
) {
  useCallStore.getState().addMetric({
    service,
    value,
    timestamp: Date.now(),
  });
}

function tool(
  name: string,
  args: Record<string, unknown>,
  result: Record<string, unknown>,
  description: string
) {
  event(
    "simulation.tool",
    name,
    "tool",
    description,
    {
      tool: name,
      arguments: args,
      result,
    }
  );
}

async function speak(
  role: TranscriptRole,
  text: string,
  signal: AbortSignal,
  options: {
    interrupted?: boolean;
  } = {}
) {
  const store = useCallStore.getState();
  const id = crypto.randomUUID();

  store.setActivity(
    role === "assistant"
      ? "agent_speaking"
      : "recipient_speaking"
  );

  const words = text.split(" ");

  for (let i = 1; i <= words.length; i += 3) {
    await wait(120, signal);

    store.setInterimTranscript({
      id,
      role,
      text: words.slice(0, i).join(" "),
      timestamp: Date.now(),
      isFinal: false,
    });
  }

  await wait(300, signal);

  store.addTranscript({
    id,
    role,
    text,
    timestamp: Date.now(),
    isFinal: true,
    interrupted: options.interrupted,
  });

  if (options.interrupted) {
    store.setActivity("interrupted");
    return;
  }

  store.setActivity("listening");

  if (role === "remote") {
    metric("stt", 812);
  } else {
    metric("llm", 906);
    metric("tts", 289);
  }

  await wait(600, signal);
}

async function simulateIVR(signal: AbortSignal) {
  const store = useCallStore.getState();

  await speak(
    "remote",
    "Welcome to Demo Insurance. For member services press one. For provider services press two.",
    signal
  );

  store.setStatus("ivr_detected");

  event(
    "ivr.detected",
    "IVR menu detected",
    "ivr",
    "Provider services menu recognized",
    {
      depth: 1,
      selected_digit: "2",
      selected_option: "Provider services",
    }
  );

  await wait(1000, signal);

  store.setStatus("ivr_navigation");

  event(
    "dtmf.queued",
    "DTMF queued · 2",
    "ivr",
    "Provider services",
    {
      digit: "2",
      depth: 1,
      destination: "Provider services",
    }
  );

  await wait(900, signal);

  await speak(
    "remote",
    "For claim status press one. For benefits and eligibility press two.",
    signal
  );

  event(
    "simulation.ivr_menu",
    "Nested IVR menu detected",
    "ivr",
    "Claim status menu recognized",
    {
      depth: 2,
      selected_digit: "1",
    }
  );

  event(
    "dtmf.queued",
    "DTMF queued · 1",
    "ivr",
    "Claim status",
    {
      digit: "1",
      depth: 2,
      destination: "Claim status",
    }
  );

  await wait(1000, signal);

  await speak(
    "remote",
    "All our representatives are currently busy. Please continue to hold.",
    signal
  );

  store.setStatus("hold");
  store.setActivity("idle");

  event(
    "hold.started",
    "Pre-human queue detected",
    "hold",
    "Conversational pipeline blocked",
    {
      phase: "pre_human",
      llm_blocked: true,
    }
  );

  await wait(3500, signal);
}

async function simulateHumanHold(
  signal: AbortSignal
) {
  const store = useCallStore.getState();

  await speak(
    "remote",
    "Could you please hold for a moment while I check the claim?",
    signal
  );

  await speak(
    "assistant",
    "Certainly. I will wait.",
    signal
  );

  store.setStatus("hold");
  store.setActivity("idle");

  const startedAt = Date.now();

  event(
    "hold.started",
    "Representative placed call on hold",
    "hold",
    "LLM suspended while retaining conversation context",
    {
      phase: "human_conversation",
      llm_blocked: true,
      context_retained: true,
    }
  );

  await wait(4500, signal);

  event(
    "simulation.hold_activity",
    "Waiting on hold",
    "hold",
    "No conversational responses generated",
    {
      llm_blocked: true,
    }
  );

  await wait(1500, signal);

  await speak(
    "remote",
    "Thank you for holding. I have the claim information now.",
    signal
  );

  store.setStatus("human_connected");

  event(
    "hold.ended",
    "Human conversation resumed",
    "hold",
    "Previous conversation context retained",
    {
      duration_ms: Date.now() - startedAt,
      llm_blocked: false,
      context_retained: true,
    }
  );

  await speak(
    "assistant",
    "Thank you. We were checking the current status of the insurance claim.",
    signal
  );
}

async function simulateBargeIn(
  signal: AbortSignal
) {
  const store = useCallStore.getState();

  await speak(
    "assistant",
    "Could you also provide the expected processing timeline and...",
    signal,
    {
      interrupted: true,
    }
  );

  event(
    "simulation.barge_in",
    "Barge-in detected",
    "voice",
    "Assistant response interrupted by recipient",
    {
      source: "hybrid_vad",
      action: "interrupt_assistant",
      interruption_latency_ms: 13,
    }
  );

  event(
    "simulation.audio_clear",
    "Pending audio cleared",
    "voice",
    "Simulated outbound audio cancellation",
    {
      action: "clear_pending_audio",
    }
  );

  await wait(250, signal);

  await speak(
    "remote",
    "Sorry to interrupt. The claim is currently under review.",
    signal
  );

  store.setActivity("processing");

  await wait(500, signal);

  await speak(
    "assistant",
    "Understood. Thank you for confirming the status.",
    signal
  );

  event(
    "simulation.barge_in_recovered",
    "Conversation recovered",
    "voice",
    "Agent responded to the new recipient turn",
    {
      context_retained: true,
    }
  );
}

async function simulate(
  config: CallConfig,
  signal: AbortSignal
) {
  const store = useCallStore.getState();

  const advanced =
    config.scenario === "advanced";

  const usesIVR =
    advanced || config.scenario === "nested_ivr";

  event(
    "call_created",
    "Outbound call initiated",
    "call",
    "Synthetic Exotel PSTN session",
    {
      direction: "outbound",
      provider: "exotel",
      claim_number: config.claimNumber,
      scenario: config.scenario,
    }
  );

  await wait(1200, signal);

  store.setStatus("ringing");

  event(
    "call.ringing",
    "Destination ringing",
    "call"
  );

  await wait(1600, signal);

  store.setStatus("answered");
  store.setActivity("listening");

  event(
    "call.connected",
    "Call connected",
    "call",
    "Synthetic bidirectional media stream",
    {
      transport: "websocket",
      sample_rate: 8000,
    }
  );

  await wait(800, signal);

  // Voicemail scenario
  if (config.scenario === "voicemail") {
    await speak(
      "remote",
      "You have reached the voicemail of the insurance claims department. Please leave a message after the beep.",
      signal
    );

    store.setStatus("voicemail");

    event(
      "voicemail.detected",
      "Voicemail detected",
      "system",
      "Human conversation remains disabled",
      {
        classification: "voicemail",
        llm_blocked: true,
      }
    );

    await wait(900, signal);

    event(
      "voicemail.outcome",
      "Voicemail skipped",
      "system",
      "No claim disclosure or tool execution",
      {
        policy: "skip",
        outcome: "skip_voicemail",
      }
    );

    event(
      "call.completed",
      "Call completed",
      "call",
      undefined,
      {
        outcome: "skip_voicemail",
      }
    );

    store.finishCall("skip_voicemail");
    return;
  }

  if (usesIVR) {
    await simulateIVR(signal);
  }

  await speak(
    "remote",
    "Hello, this is the insurance claims department. How can I help you today?",
    signal
  );

  await speak(
    "assistant",
    "Hello, I am calling to follow up on an insurance claim. Am I speaking with a claims representative?",
    signal
  );

  await speak(
    "remote",
    "Yes, you are speaking with the insurance claim representative.",
    signal
  );

  if (usesIVR) {
    event(
      "hold.ended",
      "Pre-human queue ended",
      "hold",
      "Human representative confirmed",
      {
        phase: "pre_human",
        llm_blocked: false,
      }
    );
  }

  store.setStatus("human_connected");

  event(
    "human.detected",
    "Human confirmed",
    "human",
    "Conversational agent activated",
    {
      human_confirmed: true,
    }
  );

  await speak(
    "assistant",
    "Please confirm that you are an authorized demo insurance claims representative.",
    signal
  );

  await speak(
    "remote",
    "I am an authorized demo insurance claims representative.",
    signal
  );

  event(
    "simulation.authorization",
    "Demo authorization accepted",
    "tool",
    "Synthetic claim access permitted",
    {
      authorized: true,
      scope: "demo_claim_only",
    }
  );

  store.setActivity("processing");

  tool(
    "get_claim_details",
    {},
    {
      ok: true,
      claim_number: config.claimNumber,
      billed_amount: "1250.00",
      status: "submitted",
    },
    "Synthetic claim retrieved"
  );

  await wait(700, signal);

  await speak(
    "assistant",
    `Could you provide the current status of claim ${config.claimNumber}?`,
    signal
  );

  if (advanced) {
    await simulateHumanHold(signal);
    await simulateBargeIn(signal);
  }

  await speak(
    "remote",
    advanced
      ? "My name is John. The reference number is 12976. It should be processed within five business days."
      : "The claim is currently under review. My name is John. The reference number is 12978. It should be processed within five business days.",
    signal
  );

  let values = {
    claim_status: "under_review",
    representative_name: "John",
    reference_number: advanced
      ? "12976"
      : "12978",
    processing_timeline:
      "within five business days",
  };

  function readback() {
    return (
      `Claim status: under review. ` +
      `Representative name: John. ` +
      `Reference number: ${values.reference_number}. ` +
      `Processing timeline: within five business days. ` +
      `Please say: I confirm the follow up.`
    );
  }

  tool(
    "stage_claim_followup",
    values,
    {
      ok: true,
      readback: readback(),
    },
    "Follow-up staged for confirmation"
  );

  await speak(
    "assistant",
    readback(),
    signal
  );

  if (advanced) {
    await speak(
      "remote",
      "Actually, the reference number is 12978, not 12976.",
      signal
    );

    event(
      "simulation.confirmation_invalidated",
      "Previous readback invalidated",
      "tool",
      "Recipient corrected the staged information",
      {
        field: "reference_number",
        previous_value: "12976",
        corrected_value: "12978",
        save_allowed: false,
      }
    );

    values = {
      ...values,
      reference_number: "12978",
    };

    tool(
      "stage_claim_followup",
      values,
      {
        ok: true,
        readback: readback(),
      },
      "Corrected values staged"
    );

    await speak(
      "assistant",
      readback(),
      signal
    );

    await speak(
      "remote",
      "I confirm the follow.",
      signal
    );

    tool(
      "save_claim_followup",
      values,
      {
        ok: false,
        error: "followup_confirmation_required",
      },
      "Incomplete confirmation rejected"
    );

    await speak(
      "assistant",
      "Please say: I confirm the follow-up.",
      signal
    );
  }

  await speak(
    "remote",
    "I confirmed the follow-up.",
    signal
  );

  event(
    "simulation.confirmation_accepted",
    "Explicit confirmation accepted",
    "tool",
    "Staged values authorized for saving",
    {
      transcript: "I confirmed the follow-up.",
      save_allowed: true,
    }
  );

  tool(
    "save_claim_followup",
    values,
    {
      ok: true,
    },
    "Synthetic follow-up saved"
  );

  store.setClaimResult({
    status: "under_review",
    representative: "John",
    referenceNumber: values.reference_number,
    processingTimeline:
      "Within five business days",
    confirmed: true,
  });

  tool(
    "end_call",
    {},
    {
      ok: true,
      ready_to_end: true,
    },
    "Waiting for simulated goodbye playback"
  );

  await speak(
    "assistant",
    "Thank you for your assistance. Have a great day. Goodbye.",
    signal
  );

  await wait(1000, signal);

  event(
    "simulation.playback_finished",
    "Goodbye playback finished",
    "voice",
    "Simulated local playback completion",
    {
      playback_complete: true,
      termination_allowed: true,
    }
  );

  event(
    "call.completed",
    "Call completed",
    "call",
    "Simulated automatic termination",
    {
      outcome: "claim_followup_completed",
    }
  );

  store.finishCall(
    "claim_followup_completed"
  );
}

export function startSimulation(
  config: CallConfig
) {
  const id =
    useCallStore.getState().startCall(config);

  if (!id) return false;

  activeController?.abort();

  const controller = new AbortController();

  activeController = controller;

  void simulate(config, controller.signal)
    .catch((error: unknown) => {
      if (controller.signal.aborted) return;

      console.error("Simulation failed", error);

      event(
        "simulation.error",
        "Simulation failed",
        "system"
      );

      useCallStore
        .getState()
        .finishCall("simulation_error", "failed");
    })
    .finally(() => {
      if (activeController === controller) {
        activeController = null;
      }
    });

  return true;
}

export function stopSimulation() {
  const store = useCallStore.getState();

  if (
    !store.session ||
    terminalStatuses.includes(store.session.status)
  ) {
    return;
  }

  activeController?.abort();
  activeController = null;

  event(
    "call.disconnected",
    "Simulation stopped",
    "call",
    "Stopped manually by operator",
    {
      reason: "operator_cancelled",
    }
  );

  store.finishCall(
    "operator_cancelled",
    "disconnected"
  );
}