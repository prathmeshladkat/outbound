# Limitations and production roadmap

Relay demonstrates a controlled outbound insurance claim workflow over real PSTN connections. It is a development prototype using synthetic data, not a production healthcare service. The following limitations are deliberate documentation of the current boundary, not claims of completed work.

## 1. Voice and telephony

| Area | Current limitation | Proposed improvement and verification |
|---|---|---|
| First response | Turn consolidation and bounded probe delay add latency; unfamiliar greetings may still be missed. | Evaluate diverse greetings and false probes; measure first-response distributions. |
| Startup audio | Exotel stream start can precede pipeline readiness. Initial audio loss is possible but not established. | Instrument incoming sequence/timestamps and first decoded/STT frames; add bounded buffering only if loss is demonstrated. |
| VAD and endpointing | Silero plus custom speech evidence is tuned for development calls; logs warn that the 0.5 s stop setting differs from built-in STT latency assumptions. | Benchmark endpointing with noise, accents, pauses and overlapping speech; tune against false interruptions and missed turns. |
| Barge-in | Interruption frames and clear requests are observable, but carrier playback cessation is not independently verified. | Track active playback and measure audible stop latency using synchronized recordings. |
| IVR | Heuristic menu parsing, bounded navigation and DTMF requests work for tested menus; unfamiliar prompts, loops and carrier behavior remain uncertain. | Build a menu corpus, test malformed/repeated menus and verify carrier digit delivery. |
| Hold | Spoken queue/return cues were tested; real music, silence and repeated announcements are not comprehensively evaluated. | Add labeled hold audio and long-duration tests, including false resume and timeout behavior. |
| Voicemail | Spoken imitation was tested over PSTN; actual carrier mailbox and acoustic beep performance are unverified. | Test multiple carriers, greetings and beep/no-beep cases; measure false skips and missed voicemail. |
| Language | Multilingual STT and voice routing do not establish reliable multilingual policy or extraction coverage. | Evaluate code-switching, regional accents and language-specific IVR/hold cues. |
| Audio quality | PSTN bandwidth and resampling constrain quality. | Evaluate resampling, clipping, packet gaps and audio quality with controlled recordings. |

## 2. LLM and claim workflow

The cascaded STT–LLM–TTS architecture makes text and tools inspectable, but adds network and generation delays. The final direct-human run recorded Gemini TTFB up to 5.92 seconds. Optimize prompt/context size and provider configuration, then compare alternatives using fixed conversations and quality checks. Do not trade away confirmation or authorization to reduce latency.

Human confirmation is conversational evidence, not identity verification. The demo authorization phrase is only a synthetic workflow gate. A recipient can supply inaccurate claim information; accepted tools do not prove that a payer's statement is true. The staged readback and explicit confirmation reduce accidental writes but do not eliminate STT or extraction errors. For example, a final saved timeline had awkward word order.

Production work should include structured field validation, reference-number normalization that preserves leading zeros, explicit uncertainty handling, correction/reconfirmation tests, prompt-injection evaluation, least-privilege tools, verified identity and an approved human escalation path. Evaluate extraction against labeled expected fields, including denied claims and missing information.

## 3. Reliability and scalability

| Area | Current design and risk | Proposed improvement |
|---|---|---|
| Event durability | Per-stream bounded in-memory queue (1024 entries), retries and bounded drain; overflow, crash or exhausted retries can lose events. | Durable outbox or broker with idempotent consumers and replay tests. |
| State consistency | PostgreSQL is authoritative; Redis projections and notifications are best effort. | Reconcile projections, monitor failures and test recovery after Redis outages. |
| Stale calls | Nonterminal database records can outlive provider sessions and block subsequent dialing. | Provider status reconciliation, expiry policies and audited recovery. |
| Dial failures | Ambiguous provider failures cannot safely be retried blindly. | Provider-aware idempotency and reconciliation before retry. |
| Process recovery | In-memory conversational and telephony state is not seamlessly recoverable after a worker crash. | Define restart semantics and safe call termination or recovery. |
| Dashboard | Pub/Sub is not durable; REST catch-up and polling recover persisted events only. | Test disconnects, pagination boundaries, missed events and multiple clients. |
| Termination | Local playback completion is used before ending a successful call; no carrier playback acknowledgement. | Verify final audio delivery and test cancellation races. |
| Capacity | No established concurrent-call capacity, resource budget or SLO. | Load-test isolated sessions, DB pools, queues, provider quotas and backpressure. |

## 4. Security, privacy and healthcare boundary

The dashboard uses a shared access token and restricted demo dialing. Some operational routes, including call creation and transition, lack production authentication. Media correlation/path tokens and development tunnel exposure are not substitutes for a production trust boundary. Verbose logs may include transcripts, tool arguments, responses and operational identifiers even though tool telemetry itself omits raw arguments and result bodies.

Before exposing the service beyond a controlled demo:

- Authenticate and authorize every operational route; use scoped identities, tenant isolation, rate limits and audit trails.
- Verify provider callbacks/media connections, rotate secrets and restrict public tunnel or ingress routes.
- Redact sensitive logs, define retention and deletion policies, encrypt data in transit and at rest, and restrict database and transcript access.
- Establish approved identity verification, disclosure/consent, outbound calling policies and human escalation.
- Assess applicable healthcare and privacy requirements, vendor agreements, data residency and incident response with qualified stakeholders.

Do not use real patient information in this prototype. No HIPAA or other regulatory compliance claim is made.

## 5. Observability limitations

- Service TTFB is not end-to-end mouth-to-ear latency; the custom turn-end timer may retain stale timestamps across suppressed turns.
- Interruption events and audio-clear requests are not confirmed audible barge-ins; DTMF queued is not confirmed carrier delivery.
- Generated assistant transcripts are not playback receipts. Human confirmation can occur without a separate answer-classification event.
- Classification confidence is a heuristic score, not a calibrated probability.
- Small, scripted samples cannot establish detection accuracy, reliability or production performance. See [BENCHMARKS.md](BENCHMARKS.md).

Add correlated traces across media, turn decisions, provider calls, tools and persistence; distinguish cancelled generations from completed responses; measure queue depth, drops, reconciliation failures and carrier playback where available. Avoid recording sensitive payloads merely to improve debugging.

## 6. Prioritized roadmap

These are proposed priorities, not scheduled commitments or implemented features.

| Priority | Work | Evidence required before claiming completion |
|---|---|---|
| P0 — before real data or public production access | Authentication, authorization, provider trust, secret/log hygiene, privacy and verified identity | Security review, access-control tests and approved data-handling process |
| P1 — reliability | Durable events, stale-call reconciliation, provider failure handling, safe termination | Crash/restart and failure-injection tests with consistent outcomes |
| P1 — evaluation | Repeat final-revision scenarios; labeled IVR, hold, voicemail, VAD and extraction corpus | Reproducible accuracy and error reports, including negative cases |
| P2 — latency and audio | LLM optimization, endpointing benchmarks, startup audio measurement, playback-aware barge-in | Controlled latency distributions and carrier-side audio measurements |
| P2 — scale and operations | Concurrent call tests, deployment, quotas, alerting and cost tracking | Measured capacity, resource usage, recovery and operating cost |

Dependency deprecation warnings should be addressed through a tested upgrade of the pinned Pipecat version, rather than changing a working media pipeline without regression coverage.

## 7. Current release boundary

The current revision is suitable for a local, controlled portfolio demonstration with synthetic claims and consenting test recipients. It demonstrates integration and orchestration of telephony, voice services, policy gates, claim tools, persistence and a live engineering dashboard. It does not establish production readiness, general payer compatibility, healthcare compliance or guaranteed conversational accuracy.

See [architecture](../ARCHITECTURE.md) for implementation details and [README](../README.md) for setup.
