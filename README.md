# Relay — Outbound Voice AI for Healthcare Claims

Relay is a real-time outbound telephone agent that automates fictional insurance claim follow-ups. It navigates spoken IVR menus, waits through hold queues, distinguishes conversational recipients from voicemail, and collects confirmed claim updates into structured database records.

Built as an engineering prototype to explore the difficult parts of conversational telephony: turn-taking, audio interruption, deterministic call control, constrained LLM tools and operational observability. Live tests use real PSTN connections with scripted recipients and fictional claims, not actual patient data or insurer integrations.

## Engineering highlights

| Capability | Implementation |
| --- | --- |
| Bidirectional PSTN audio | Exotel media WebSocket, call-ID correlation and sample-rate conversion |
| Nested IVR | Transcript-based menu parsing, stateful navigation, DTMF queueing and timeout recovery |
| Human detection | Conversational evidence, completed-turn consolidation and guarded greeting probes |
| Hold handling | Pre-human queue detection and mid-conversation hold/recovery policies |
| Voicemail | Greeting classification and skip policy that suppresses unnecessary conversation |
| Hybrid speech handling | Silero VAD, speech activity tracking, STT evidence and Pipecat interruption frames |
| Controlled tool execution | Demo authorization, staged follow-up, verbal confirmation, validation and idempotent persistence |
| Call orchestration | Explicit lifecycle transitions, PostgreSQL event history and Redis state projections |
| Observability | Live transcript, engineering events, service TTFB metrics and structured outcomes |

## Dashboard

The React dashboard supports a local simulation mode and a token-protected live mode. Simulation does not require telephony credentials. Live mode reads persisted call and claim records, receives WebSocket notifications and can initiate calls to an approved demo destination when dialing is enabled.

**Structured outcome from a live PSTN test**

![Structured claim outcome showing fictional claim status, representative and reference](docs/assets/claim-outcome.png)

**Engineering event indicators**

![Persisted human detection, interruption, audio clear and tool execution indicators](docs/assets/engineering-indicators.png)

## Architecture

```mermaid
flowchart LR
    UI[React dashboard] <-->|REST and WebSocket| API[FastAPI]
    API -->|Dial request| EX[Exotel]
    EX <-->|PSTN| TEL[Telephone recipient]
    EX <-->|Bidirectional media WebSocket| PIPE[Pipecat voice pipeline]
    PIPE --> STT[Deepgram STT]
    PIPE --> LLM[Gemini LLM]
    PIPE --> TTS[Deepgram TTS]
    PIPE --> POLICY[Telephony policies and claim tools]
    POLICY --> ORCH[Call orchestration]
    API --> ORCH
    ORCH --> PG[(PostgreSQL)]
    ORCH --> REDIS[(Redis)]
    REDIS -->|Event notifications| API
```

The diagram is a logical overview, not a deployment topology. PostgreSQL is the durable record; Redis provides temporary state projections and best-effort notifications. The dashboard reconciles notifications with persisted records rather than treating Pub/Sub as durable event delivery.

### Claim workflow

1. Initiate an outbound call and correlate the provider stream with a local call record.
2. Handle IVR, hold or voicemail before enabling normal conversation.
3. Confirm conversational human evidence and obtain explicit fictional-demo authorization.
4. Retrieve the claim through `get_claim_details`.
5. Collect and stage the update using `stage_claim_followup`.
6. Read back the details and obtain confirmation; corrections invalidate the staged confirmation.
7. Validate and persist through `save_claim_followup`.
8. Invoke `end_call` and wait for local goodbye playback before shutting down the pipeline.

The demo authorization phrase is a workflow gate, not real identity verification. The LLM proposes tool actions; backend policies enforce the persistence requirements.

## Technology stack

| Layer | Technology |
| --- | --- |
| Backend | Python 3.12+, FastAPI, asyncio, uv, SQLAlchemy async, Alembic |
| Voice | Pipecat 1.15.0, Exotel, Silero VAD |
| AI services | Deepgram Nova-3 STT, Gemini 3.5 Flash-Lite, Deepgram Aura-2 TTS |
| Data | PostgreSQL, Redis |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Zustand, TanStack Query, Recharts |

## Validation

Selected development observations from controlled real-PSTN tests (December 2026):

| Scenario | Observed result |
| --- | --- |
| Direct human, final greeting regression | All 10 manual acceptance checks passed; follow-up persisted and call completed |
| Nested IVR and hold | Two DTMF selections, two matched hold periods, successful claim follow-up in a scripted scenario |
| Spoken voicemail simulation | Skip outcome, no assistant speech or claim tools, automatic termination |
| Greeting recovery | 4.235 s from final transcript to local bot speech-start event |
| Final direct call | 143.69 s total backend-reported call duration; four accepted tool invocations |

These are individual development runs, not statistically representative benchmarks. DTMF queue events and audio-clear serialization do not independently prove carrier delivery. Local speech-start/stop events do not measure audible telephone latency. The voicemail test used a spoken simulation over PSTN, not carrier voicemail.

The final backend unit regression suite was reported passing by the developer, and the recovered frontend production build was reported successful. Reproduce locally using the commands below.

## Local setup

### Prerequisites

- Python 3.12+, uv, Node.js compatible with the locked Vite version, and pnpm.
- Running PostgreSQL and Redis instances for backend/live mode.
- Deepgram, Gemini and Exotel credentials only for live voice calls.
- A public TLS WebSocket endpoint reachable by Exotel for live PSTN streaming.
- Linux/WSL is recommended for the local audio dependencies; system audio/build libraries may be required.

### 1. Run the simulation dashboard

From the repository root:

```bash
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:5173`. Simulation mode is the default. No real telephone call is placed by the simulator.

### 2. Configure the backend

From the repository root, create a private `.env` file. The values below are examples; replace credentials and destinations with your own. Keep dialing disabled until the live setup has been verified.

```dotenv
DATABASE_URL=postgresql+asyncpg://voice_user:YOUR_PASSWORD@localhost:5432/payer_voice
REDIS_URL=redis://localhost:6379/0
DASHBOARD_ACCESS_TOKEN=REPLACE_WITH_RANDOM_SECRET
DASHBOARD_DIAL_ENABLED=false
DASHBOARD_ALLOWED_PHONE=
DEEPGRAM_API_KEY=
GEMINI_API_KEY=
EXOTEL_API_KEY=
EXOTEL_API_TOKEN=
EXOTEL_ACCOUNT_SID=
EXOTEL_API_HOST=
EXOTEL_CALLER_ID=
EXOTEL_PROBE_TOKEN=REPLACE_WITH_DIFFERENT_RANDOM_SECRET
EXOTEL_STREAM_URL=
EXOTEL_TEST_TO=
VOICEMAIL_POLICY=skip
```

Generate each token independently with `python -c 'import secrets; print(secrets.token_urlsafe(32))'`. Provision the database and Redis separately; use credentials matching your local services.

```bash
uv sync --locked
uv run alembic upgrade head
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Check readiness:

```bash
curl http://localhost:8000/ready
```

### 3. Enable the live demo (optional)

Configure the Exotel account for bidirectional media streaming and use an approved test telephone number. Set `EXOTEL_TEST_TO` and `DASHBOARD_ALLOWED_PHONE` to the same authorized destination. Set `EXOTEL_STREAM_URL` to `wss://YOUR_HOST/ws/exotel-outbound/YOUR_EXOTEL_PROBE_TOKEN` (without a call ID; the backend appends it).

Expose only the required media route through a suitably restricted TLS gateway. Do not expose the entire development API to the internet: some legacy operational routes are unauthenticated. Keep raw logs and credentials private.

Seed the fictional claim from the repository root:

```bash
uv run python -m scripts.seed_demo_claim
```

Set `DASHBOARD_DIAL_ENABLED=true`, restart the backend, switch the dashboard to Live mode and enter the dashboard access token. Use the confirmation dialog to dial the demo claim. Provider charges may apply. Never dial an unapproved recipient.

### 4. Run regression checks

```bash
uv lock --check
uv run python -m unittest discover -s tests/unit -p 'test_*.py' -v
cd frontend
pnpm build
```

The Vite development proxy forwards `/dashboard` HTTP and WebSocket requests to port 8000. A production frontend deployment would need an equivalent routing and authentication configuration.

## Repository layout

```text
app/
  api/              REST routes and WebSocket handlers
  core/             Settings and service lifecycle
  database/         SQLAlchemy models and sessions
  orchestration/    Call lifecycle and event policies
  repositories/     Data access
  services/         Claim workflow and telemetry
  telephony/        Exotel integration
  voice/            Pipecat pipeline, processors and telephony policies
alembic/            Database migrations
scripts/            Fictional claim seed
tests/             Regression and integration test sources
frontend/           React dashboard and simulation
```

## Scope and limitations

Relay is a local engineering prototype, not a production healthcare service. It has not been validated for real patient data, arbitrary insurer menus, carrier voicemail, concurrent call capacity or healthcare compliance. The demo authorization gate is not identity verification. Other open areas include provider failure recovery, durable event delivery, stale-call reconciliation, startup audio measurement, playback-aware barge-in, latency optimization and transcript field normalization.

No production deployment or compliance certification is claimed.
