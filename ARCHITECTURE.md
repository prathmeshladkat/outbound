# Relay — System architecture

Relay is a local-first engineering prototype for outbound insurance-claim follow-up over real telephone connections. It combines streaming speech services with application-owned telephony policies, transactional claim tools and a live engineering dashboard. All claim data is synthetic; conversational authorization is not real identity verification.

## 1. System boundaries

```mermaid
flowchart LR
    UI[React dashboard] -->|REST / dial| API[FastAPI]
    API -->|Dial request| EX[Exotel]
    EX <-->|PSTN| PHONE[Recipient]
    EX <-->|Bidirectional media WebSocket| PIPE[Per-call Pipecat pipeline]
    PIPE <-->|Streaming speech| DG[Deepgram STT and TTS]
    PIPE <-->|Context and tools| LLM[Gemini]
    PIPE -->|Events| Q[Async event sink]
    PIPE -->|Claim tools| DB[(PostgreSQL)]
    Q --> M[Call manager]
    API --> DB
    M --> DB
    M --> R[(Redis projection and Pub/Sub)]
    R --> WS[Dashboard WebSocket]
    WS -->|Invalidation notifications| UI
    UI -->|Fetch authoritative records| API
```

The media plane is separate from the dashboard control plane. PostgreSQL is authoritative for persisted calls, events and follow-ups; Redis provides a best-effort projection and notification channel. The browser does not transport telephone audio or invoke speech models directly.

## 2. Outbound call establishment

```mermaid
sequenceDiagram
    participant UI as Dashboard
    participant API as FastAPI
    participant DB as PostgreSQL
    participant R as Redis
    participant EX as Exotel
    UI->>API: POST /dashboard/calls/dial
    API->>DB: Validate demo claim and active calls
    API->>R: SET cooldown NX EX 180
    API->>DB: Create initiated call
    API->>EX: Dial with correlated stream URL
    EX-->>API: Provider call identifier
    API->>DB: Bind provider identity
    EX->>API: Correlated media WebSocket
    API->>DB: Bind stream identity / persist connected event
    API->>API: Run per-call pipeline
```

`app/api/routes/dashboard.py` requires dashboard bearer authentication, an explicit dialing enable flag, the seeded demo claim and an approved destination. A nonterminal call blocks another attempt. Redis `SET NX EX` adds a 180-second cooldown; Redis failure blocks dashboard dialing. This is a demo safeguard, not a distributed exactly-once dialing protocol. The lower-level dial route has its own token boundary.

`app/services/call_identity.py` binds provider and stream identifiers under a PostgreSQL row lock and rejects conflicting identities. A provider request with an uncertain result is not blindly retried. A stale nonterminal record may require manual reconciliation. The diagram shows a typical order; provider callbacks and the dial response can race.

## 3. Audio transport and processor ordering

The correlated outbound route is `/ws/exotel-outbound/{token}/{call_id}`. The serializer handles Exotel start, media, DTMF and stop messages. Incoming base64 PCM16 is decoded and converted from 8 kHz to 16 kHz; outgoing 24 kHz TTS PCM is converted to 8 kHz and encoded as media messages. The incoming adapter retains the previous sample for linear interpolation; the outgoing adapter averages groups of three samples and retains incomplete groups across chunks. These simple resamplers are not production-quality anti-aliasing filters.

The full outbound pipeline with claim workflow and telemetry enabled is:

```mermaid
flowchart TD
    A[WebSocket input] --> B[VoicemailAudio]
    B --> C[Deepgram STT]
    C --> D[TranscriptProcessor]
    D --> E[TelemetryObserver: remote]
    E --> F[AnswerClassificationProcessor]
    F --> G[IVRProcessor]
    G --> H[AudioEnergyProcessor]
    H --> I[VADProcessor]
    I --> J[SpeechActivityMonitor]
    J --> K[OutboundVoiceGate]
    K --> L[LLM user aggregator]
    L --> M[Gemini and tools]
    M --> N[ClaimPlayback: response monitor]
    N --> O[LatencyMonitor]
    O --> P[LLMResponseLogger]
    P --> Q[LanguageVoiceRouter]
    Q --> R[Deepgram TTS]
    R --> S[LLM assistant aggregator]
    S --> T[VoicemailPlayback]
    T --> U[TelemetryObserver: agent]
    U --> V[ClaimPlayback: output monitor]
    V --> W[WebSocket output]
```

Source: `app/voice/pipeline.py`, `app/voice/serializers/exotel.py`, `app/voice/telephony/audio_adapter.py`. The diagram is the configured downstream path, not a claim that every frame traverses every processor or that control frames never travel upstream. Inbound and IVR-test modes conditionally omit processors.

STT receives audio before the conversational gate, allowing automated prompts to be transcribed without treating them as LLM conversation. Speech activity and completed-turn evidence coordinate decisions outside the LLM. The gate suppresses pre-human transcript and VAD frames, permits a bounded introduction, and blocks relevant frames during voicemail and hold. This reduces accidental responses and unnecessary inference, but depends on heuristic recognition and timing.

## 4. Telephony policies

### Human confirmation and greeting recovery

`HumanConfirmationPolicy` combines classifier exclusions, human-candidate evidence and replies to an explicit probe. It confirms on two candidate turns with at least one strong turn, or strong evidence after a probe. This is a conversational heuristic, not proof of a live human.

The initial greeting timer waits for the stream start and then three seconds for speech or transcripts. Incoming activity cancels the automatic greeting. The Phase 8H fix allows a completed ambiguous introduction such as “This is John speaking” to schedule a probe after 1.5 seconds. The probe rechecks speech activity, pending turn fragments, call termination, classification and IVR context before dispatch. Queue, voicemail and menu-like language are excluded by policy. The probe itself does not authorize claim tools. A later confirmed human activates the conversational gate.

### Nested IVR and DTMF

`IVRProcessor` combines transcript fragments, normalizes menu text and uses rule-based menu detection and navigation state. A pending digit is dispatched after a 2.5-second quiet interval, with checks for active speech, pending fragments and menu version changes. A subsequent menu timeout can permit recovery rather than forcing immediate call failure.

`ExotelDTMFAdapter` synthesizes in-band DTMF PCM at 8 kHz and packages it into base64 media messages; the current serializer expects one message per DTMF frame. This is not an out-of-band carrier DTMF API. `dtmf.queued` records submission to the pipeline, not carrier delivery or menu recognition. Real PSTN tests exercised a nested menu role-play with digits 2 and 1.

### Hold and recovery

Pre-human queue announcements are recognized in the post-DTMF waiting or recoverable timeout context. Mid-conversation hold is handled separately by the hold controller and outbound gate. While blocked, relevant conversational frames are suppressed; recovery resumes the existing conversation rather than constructing a fresh LLM context. This is transcript-driven hold handling, not a general-purpose music classifier.

### Voicemail

The voicemail policy uses transcript evidence and a separate streaming narrow-band tone candidate detector. The latter analyzes 40 ms PCM windows across 400–2000 Hz and reports qualifying tone candidates after the trailing edge. A tone candidate alone is not proof of voicemail. The outbound skip policy suppresses conversation and ends the call without saving a claim follow-up. Spoken voicemail role-play over PSTN has been tested; real carrier voicemail and acoustic beep behavior remain unverified.

### VAD and interruption

Silero VAD supplies speech start/stop signals; the application hybrid controller and energy/turn logic track speech evidence. The configured VAD uses confidence 0.7, start 0.2 s, stop 0.5 s and minimum volume 0.6. Pipecat interruption frames are serialized into Exotel `clear` requests. An interruption event may occur even when no bot audio is playing, and serialization does not prove remote playback was cleared. The system does not claim carrier-acknowledged barge-in latency.

## 5. Call lifecycle and persistence

```mermaid
stateDiagram-v2
    [*] --> initiated
    initiated --> ringing
    initiated --> answered
    ringing --> answered
    ringing --> voicemail
    answered --> ivr_detected
    answered --> ivr_navigation
    answered --> human_connected
    answered --> hold
    answered --> voicemail
    ivr_detected --> ivr_navigation
    ivr_detected --> hold
    ivr_detected --> human_connected
    ivr_navigation --> hold
    ivr_navigation --> human_connected
    hold --> ivr_navigation
    hold --> human_connected
    human_connected --> hold
    hold --> voicemail
    ivr_navigation --> voicemail
    ivr_detected --> voicemail
    human_connected --> completed
    voicemail --> completed
    completed --> [*]
```

This diagram emphasizes normal paths. The authoritative transition table in `app/orchestration/state_machine.py` also permits failed/disconnected from every nonterminal state, busy from initiated/ringing, and completed from nonterminal states other than initiated/ringing. Same-state transitions are permitted; transitions away from terminal states are rejected. `event_policy.py` adds event-specific guards. The business outcome is separate from the lifecycle status: a completed voicemail skip is not a successful claim follow-up.

```mermaid
erDiagram
    INSURANCE_CLAIMS ||--o{ CALLS : relates_to
    CALLS ||--o{ CALL_EVENTS : records
    CALLS ||--o| CLAIM_FOLLOWUPS : produces
```

Calls use UUID identity and optional claim/provider/stream associations. Events use a monotonically allocated bigint primary key and a unique event UUID for deduplication. Follow-ups have a unique call foreign key. The call manager uses row locks, transactional event/state updates and post-commit projection refresh. Event order in the dashboard is database ID order, not a universal distributed timestamp order.

## 6. Controlled claim tool execution

```mermaid
sequenceDiagram
    participant H as Recipient
    participant L as Gemini
    participant W as ClaimWorkflow
    participant DB as PostgreSQL
    H->>W: Demo authorization phrase via completed turn
    L->>W: get_claim_details
    W->>DB: Validate correlated outbound demo call
    DB-->>W: Synthetic claim
    W-->>L: Limited claim fields
    L->>W: stage_claim_followup
    W-->>L: Canonical readback
    L->>H: Readback and confirmation request
    H->>W: Explicit confirmation via transcript
    L->>W: save_claim_followup
    W->>DB: Validate and persist under lock
    L->>W: end_call
    W-->>L: Ready to end
    L->>H: Goodbye
    Note over W: Local playback evidence and quiet grace
    W->>W: Cancel pipeline with business outcome
```

`app/services/claim_workflow.py` serializes tool execution with an asyncio lock and locks the call row in the database transaction. Tools require an allowed conversation, explicit normalized demo authorization, the seeded claim ID, matching destination and nonterminal outbound call. Retrieval excludes patient/member and tax identifiers. Follow-up validation restricts status values, field names, types and lengths.

Staging produces a canonical readback. The application observes generated readback text and an explicit recipient confirmation; unknown replies invalidate readback evidence, and restaging resets confirmation. Saving requires exact staged values. Repeating an identical saved record is idempotent; conflicting values are rejected. The unique database constraint is a second line of defense. Readback observation is not proof the recipient heard the entire audio.

`end_call` requires a saved follow-up. Playback monitors track local response/TTS/audio/bot events. The termination watchdog requires allowed state, no active recipient speech and a one-second ready grace, and resets pending termination on speech, disallowed state or a 20-second timeout. Local completion is not carrier playback acknowledgment.

## 7. Asynchronous events and dashboard consistency

```mermaid
sequenceDiagram
    participant P as Voice processor
    participant Q as AsyncEventSink
    participant M as CallManager
    participant DB as PostgreSQL
    participant R as Redis
    participant UI as Dashboard
    P->>Q: emit (nonblocking enqueue)
    Q->>M: FIFO consumer
    M->>DB: Transaction and event UUID deduplication
    M->>R: Refresh projection and publish metadata
    R-->>UI: Via authenticated dashboard WebSocket
    UI->>DB: Via REST cursor query
    DB-->>UI: Persisted events
```

`AsyncEventSink` uses a bounded in-memory queue (1024 entries), one consumer per correlated stream, up to three persistence attempts with backoff and a ten-second timeout per attempt. Close attempts a bounded drain (15 seconds). Overflow, exhausted retries and process crashes can lose events; this is not a durable message broker or transactional outbox. Keeping persistence off the frame-processing path reduces blocking but trades durability for simplicity.

The dashboard WebSocket sends metadata notifications rather than full transcripts. The client invalidates active queries and reconnects with backoff. The live monitor uses cursor-based REST catch-up, event-ID deduplication and periodic reconciliation; history and claim lists use paginated REST. Redis Pub/Sub itself has no replay guarantee. Active calls are nonterminal database records, not independent evidence of a live media connection.

Key routes (all dashboard REST routes use the dashboard token):

| Route | Purpose |
|---|---|
| GET /dashboard/calls | Paginated call history |
| GET /dashboard/calls/{call_id} | Call and follow-up details |
| GET /dashboard/calls/{call_id}/events | Cursor-based event retrieval |
| GET /dashboard/active-calls | Nonterminal calls |
| GET /dashboard/claims | Searchable claim list |
| GET /dashboard/claims/{claim_id} | Claim details |
| GET /dashboard/claims/{claim_id}/followups | Follow-up history |
| GET /dashboard/analytics | Persisted aggregate metrics |
| POST /dashboard/calls/dial | Restricted demo dialing |
| WS /dashboard/ws | Authenticated notification channel |

Frontend implementation: `src/features/dashboard/useDashboardRealtime.ts`, `useLiveCallEvents.ts`, `liveAnalytics.ts`, `dashboardStore.ts` and `realtimeStore.ts`. React Query manages server state; Zustand manages runtime mode and connection state. Simulation is separate from live data and does not dial a telephone. Dashboard credentials are runtime state, not persistent browser history.

## 8. Observability and measurement boundaries

Persisted events include final remote and generated assistant transcripts, call transitions, answer/IVR/hold/voicemail evidence, interruption and audio-clear events, tool invocation/result metadata and service metrics. Tool telemetry does not include raw arguments or result bodies, although development debug logs can contain conversation context and tool data.

The dashboard derives STT, LLM and TTS latency from Pipecat TTFB samples. These are service-level observations, not a mouth-to-ear measurement. Assistant transcript text is generated content, not a playback receipt. Tool acceptance is an application result, not independent validation of the recipient's claim information. Answer classification scores are heuristic scores, not calibrated probabilities. A human-confirmation event may exist without a separate answer-classification record.

## 9. Design trade-offs and production boundary

| Decision | Benefit | Limitation |
|---|---|---|
| Cascaded STT–LLM–TTS | Inspectable text, tools and per-service metrics | Network and turn latency accumulate |
| Rule-based telephony policies | Predictable gating and targeted tests | Limited coverage of unfamiliar prompts and languages |
| Per-call in-memory state | Simple isolation and low coordination overhead | No seamless process-crash recovery |
| PostgreSQL plus Redis | Durable records and responsive dashboard | Projection/notification failures require reconciliation |
| Bounded asynchronous queue | Keeps database I/O off the media path | Events can be lost |
| Local playback evidence | Safer termination than ending immediately after a tool | No carrier playback guarantee |
| Synthetic claim authorization | Demonstrates constrained tool workflow | Not identity verification or healthcare compliance |

The prototype must not process real patient data or be exposed as a production service. Some development/operational routes lack production authentication; path tokens and verbose logs require careful handling. Future work includes durable events, provider reconciliation, stronger authorization, log redaction, startup audio measurement, resampling quality, carrier playback evidence, broader IVR/voicemail evaluation, concurrency testing and healthcare-specific privacy controls.

## 10. Source map

| Area | Source |
|---|---|
| HTTP and media entry points | `app/api/routes/calls.py`, `app/api/routes/dashboard.py`, `app/api/websocket/exotel.py` |
| Pipeline and audio | `app/voice/pipeline.py`, `app/voice/serializers/exotel.py`, `app/voice/telephony/audio_adapter.py` |
| Telephony decisions | `app/voice/telephony/answer/`, `ivr/`, `hold/`, `voicemail/` |
| Lifecycle | `app/orchestration/call_manager.py`, `state_machine.py`, `event_policy.py` |
| Claim tools | `app/services/claim_workflow.py`, `app/voice/llm/claim_tools.py`, `app/voice/llm/termination.py` |
| Persistence | `app/database/models/`, `alembic/`, `app/services/event_queue.py` |
| Dashboard | `app/api/websocket/dashboard.py`, `frontend/src/features/dashboard/` |
| Regression tests | `tests/unit/` |

This document describes the final Phase 8H source snapshot. Diagrams are explanatory abstractions, not generated runtime traces. See the README for setup and demonstration scope.
