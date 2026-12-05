# Testing and benchmarks

Relay is an outbound voice AI engineering prototype for synthetic insurance claim follow-ups. These results describe controlled development calls over Exotel PSTN, not a production workload or a statistically representative evaluation.

## 1. Test scope and reproducibility

- Backend: Python, FastAPI, Pipecat 1.15, Deepgram STT/TTS, Gemini, PostgreSQL and Redis.
- Environment: local WSL development backend, public media tunnel and a telephone recipient acting out scripted scenarios.
- Data: fictional claim DEMO-CL-001; no real patient records.
- The final greeting regression suite was reported passing by the developer; the expected count was 148. The exact final runner count was not captured. The frontend production build and live dashboard were also reported working after recovery.

Run from the repository root:

```bash
uv run python -m unittest discover -s tests/unit -p 'test_*.py' -v
```

From `frontend/`, run `pnpm build`. Unit tests cover policy decisions, state transitions, claim confirmation and persistence guards, dashboard authentication and telemetry; they do not replace real telephony tests.

## 2. Selected live scenarios

| Scenario | Date (2026) | Observed result | Call duration |
|---|---|---|---:|
| Direct human, before greeting fix | Dec 4 | Follow-up saved; initial silence required repeated greeting; representative missing | 174.45 s |
| Nested IVR and hold | Dec 4 | Follow-up saved; two DTMF requests, two hold cycles, human confirmation | 263.24 s |
| Spoken voicemail greeting | Dec 4 | Skipped, automatic termination; no claim follow-up | 6.53 s |
| Direct human, after greeting fix | Dec 4 | All 10 developer acceptance checks passed; follow-up saved and call ended automatically | 143.69 s |

Durations are backend call-handler log values. The advanced call's first half of terminal output was unavailable; its IVR and aggregate event counts are dashboard observations, not a complete independently reconstructed trace. Advanced and voicemail calls preceded the final greeting patch; only the direct-human scenario was repeated after that patch. The voicemail scenario used a spoken imitation over PSTN, not a carrier mailbox or acoustic beep test.

## 3. Greeting recovery

The earlier direct-human call stalled after an ambiguous greeting. The final patch extends eligibility for a bounded conversational probe without granting human confirmation or claim authorization.

Final direct-human trace (relative to final greeting transcript):

| Event | Relative time |
|---|---:|
| Final transcript | 0 ms |
| Completed turn / probe scheduled | 1,014 ms |
| Probe dispatched | 2,515 ms |
| Gemini TTFB recorded | 3,848 ms |
| Local bot speaking event | 4,235 ms |

The recipient did not need to repeat the greeting. The agent asked whether it was speaking to a representative before activating the claim conversation. The interval includes turn consolidation and a deliberate 1.5-second probe delay. It is not a measurement at the telephone speaker, and the before/after calls are not a controlled latency experiment.

## 4. Service latency

TTFB values below are calculated from the service-specific `TTFB` log entries, converted from seconds to milliseconds and rounded. They are arithmetic means of observed samples, not averages across calls. Missing observations are not treated as zero.

| Call | Service | Samples | Mean (ms) | Min (ms) | Max (ms) |
|---|---|---:|---:|---:|---:|
| Direct human, before fix | STT | 10 | 772 | 737 | 910 |
| | LLM | 13 | 1894 | 1129 | 3427 |
| | TTS | 8 | 274 | 262 | 292 |
| Direct human, after fix | STT | 11 | 775 | 752 | 803 |
| | LLM | 13 | 2498 | 83 | 5920 |
| | TTS | 7 | 316 | 304 | 340 |
| Earlier nested IVR (Dec 1) | STT | 17 | 835 | 760 | 1126 |
| | LLM | 13 | 907 | 370 | 1436 |
| | TTS | 8 | 290 | 265 | 328 |

For the Dec 4 advanced call, the dashboard reported STT 790 ms (23 samples), LLM 1852 ms (16), and TTS 312 ms (10). These are dashboard aggregates, not recomputed from the incomplete terminal log.

The final direct-human call shows that LLM latency is a significant optimization opportunity. Samples include tool-related and interrupted generations; a short sample does not necessarily represent a complete spoken response. STT, LLM and TTS TTFB must not be added together and advertised as end-to-end conversational latency. Network, turn detection, text aggregation, audio buffering and carrier playback also contribute. The dashboard supports per-service percentiles, but small sample sizes do not establish tail-latency SLOs.

## 5. Telephony policy observations

| Measurement | Observed interval | Interpretation |
|---|---:|---|
| Advanced call: VAD speech start to interruption broadcast | 2 ms | Internal frame processing |
| Advanced call: VAD speech start to local bot stop | 19 ms | Not carrier audio cessation |
| Advanced call: final hold request to hold activation | 9 ms | Policy reaction after transcription |
| Advanced call: final return phrase to hold release | 26 ms | Policy reaction after transcription |
| Voicemail: final transcript to skip decision | 5 ms | Text-policy reaction |
| Voicemail: skip decision to call-handler end | 569 ms | Local teardown interval |

The advanced call reported two hold cycles totaling about 64 seconds and two queued DTMF digits (2, then 1). Queued DTMF is not a carrier delivery receipt. Interruption and audio-clear counters describe observed frames and generated clear requests, not a count of independently verified audible barge-ins.

## 6. Claim workflow verification

The final direct-human call returned `under_review`, representative John, reference 12978 and a five-business-day timeline. The saved timeline wording was imperfect ("within business five days"). Four tool invocations were accepted and none rejected. Earlier testing exercised rejected saves before confirmation and correction/reconfirmation paths. The final call completed automatically after local goodbye playback.

Acceptance checks reported passing: first-greeting response, no premature speech, human detection, demo authorization, claim retrieval, representative capture, reference/timeline capture, confirmation and persistence, automatic termination, dashboard outcome/telemetry.

![Final claim outcome](assets/claim-outcome.png)

![Final engineering indicators](assets/engineering-indicators.png)

## 7. Evidence and limits

Source evidence: development call logs dated Dec 1 and Dec 4, final dashboard screenshots, developer-reported regression and acceptance results. Raw logs are intentionally not distributed because they may contain conversation context and operational identifiers. No independent load test, acoustic mouth-to-ear measurement, calibrated detection accuracy, production uptime or cost benchmark has been performed. These selected successful and unsuccessful observations are not a success-rate denominator.

Next evaluation: repeat all scenarios on the final revision, build a labeled audio/transcript corpus, measure carrier-side playback, run concurrency and failure-injection tests, and report sample counts and distributions under a fixed configuration. See [LIMITATIONS.md](LIMITATIONS.md).
