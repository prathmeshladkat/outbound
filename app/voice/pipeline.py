from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.runner import PipelineRunner
from pipecat.pipeline.task import PipelineTask, PipelineParams
from pipecat.services.deepgram.stt import DeepgramSTTService
import asyncio
import os
from pipecat.frames.frames import TTSSpeakFrame, InterruptionFrame
from app.voice.telephony.voicemail.policy import VoicemailMachine, Policy, State
from app.voice.processors.voicemail_audio import VoicemailAudio, VoicemailPlayback

from pipecat.frames.frames import LLMMessagesAppendFrame
from pipecat.frames.frames import LLMRunFrame


from app.core.config import settings
from app.voice.processors.transcript import TranscriptProcessor
from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.audio.vad.vad_analyzer import VADParams
from pipecat.processors.audio.vad_processor import VADProcessor

from app.voice.processors.speech_activity import SpeechActivityMonitor
from app.voice.vad.hybrid_controller import HybridVADController
from app.voice.processors.audio_energy import AudioEnergyProcessor
from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat.processors.aggregators.llm_response_universal import (
    LLMContextAggregatorPair,
)
from app.voice.llm.gemini import create_llm
from app.voice.llm.prompts import SYSTEM_PROMPT
from app.voice.processors.llm_response import LLMResponseLogger
from app.voice.processors.frame_debug import FrameDebugProcessor
from app.voice.tts.deepgram import create_tts
from pipecat.processors.aggregators.llm_response_universal import (
    LLMContextAggregatorPair,
    LLMUserAggregatorParams,
)
from pipecat.turns.user_stop import SpeechTimeoutUserTurnStopStrategy
from pipecat.turns.user_turn_strategies import UserTurnStrategies
from app.voice.processors.latency import LatencyMonitor
from app.voice.processors.language_voice_router import LanguageVoiceRouter
from loguru import logger
from app.voice.processors.ivr_processor import IVRProcessor
from app.voice.telephony.ivr.dtmf_output import make_dtmf_output_frame
from app.voice.telephony.ivr.state import IVRState
from uuid import uuid4

from app.voice.processors.answer_classification import (
    AnswerClassificationProcessor,
)
from app.voice.telephony.answer.turn_coordinator import TurnCoordinator
from app.voice.telephony.answer.human_policy import HumanConfirmationPolicy
from app.voice.processors.outbound_voice_gate import OutboundVoiceGate
from app.voice.telephony.events import InMemoryCallEventSink
from app.voice.telephony.hold.controller import HoldController
from app.voice.telephony.hold.pre_human import is_queue_announcement, queue_context_allowed
from app.voice.telephony.answer.models import (
    AnswerType,
    AnswerDecision,
    CallEvent,
    CallEventType,
)


async def run_transcription_pipeline(
    transport,
    *,
    call_mode: str = "inbound",
    stream_started_event: asyncio.Event | None = None,
    enable_outbound_voice: bool = False,
    call_id: str | None = None,
    event_sink=None,
    demo_claim_enabled: bool = False,
    stream_stopped_event: asyncio.Event | None = None,
):
    stt = DeepgramSTTService(
        api_key=settings.deepgram_api_key,
        sample_rate=16000,
        settings=DeepgramSTTService.Settings(
            model="nova-3",
            language="multi",
            interim_results=True,
            punctuate=True,
            smart_format=True,
        ),
    )

    energy = AudioEnergyProcessor()
    hybrid = HybridVADController()
    transcript = TranscriptProcessor(hybrid_controller=hybrid)
    call_id = str(call_id) if call_id is not None else str(uuid4())
    persistent_telemetry = event_sink is not None
    if event_sink is None:
        event_sink = InMemoryCallEventSink()


    def handle_answer_classification(decision):
        event_sink.emit(
            CallEvent(
                call_id=call_id,
                event_type=CallEventType.ANSWER_CLASSIFIED,
                payload={
                    "answer_type": decision.answer_type.value,
                    "confidence": decision.confidence,
                    "reason": decision.reason,
                },
            )
        )

        if decision.answer_type == AnswerType.IVR:
            event_sink.emit(
                CallEvent(
                    call_id=call_id,
                    event_type=CallEventType.IVR_DETECTED,
                )
            )

        elif decision.answer_type == AnswerType.VOICEMAIL:
            event_sink.emit(
                CallEvent(
                    call_id=call_id,
                    event_type=CallEventType.VOICEMAIL_DETECTED,
                )
            )


    human_policy = HumanConfirmationPolicy()
    def on_hold_transition(transition):
        logger.info("[HOLD] {} -> {} action={} reason={}", transition.previous.value,
                    transition.current.value, transition.action, transition.reason)
        event_type = {"hold_started": CallEventType.HOLD_STARTED,
                      "hold_ended": CallEventType.HOLD_ENDED}.get(transition.action)
        if event_type is not None:
            event_sink.emit(CallEvent(call_id=call_id, event_type=event_type,
                                      payload={"reason": transition.reason}))

    hold_controller = HoldController(on_transition=on_hold_transition)
    voice_gate = OutboundVoiceGate(hold_controller=hold_controller)
    hold_tasks = set()
    voicemail = VoicemailMachine(os.getenv("VOICEMAIL_POLICY", "skip") if call_mode == "outbound" and enable_outbound_voice else Policy.SKIP)
    voicemail_enabled = call_mode == "outbound" and enable_outbound_voice
    voicemail_outcome = None
    voicemail_task = None
    voicemail_watchdog_task = None
    voicemail_audio = None

    async def finish_voicemail(outcome):
        nonlocal voicemail_outcome
        voicemail_outcome = outcome
        logger.info("[VOICEMAIL] outcome={}", outcome)
        event_sink.emit(CallEvent(call_id=call_id, event_type=CallEventType.VOICEMAIL_OUTCOME,
                                  payload={"outcome": outcome}))
        await task.cancel(reason=outcome)

    def voicemail_action(action):
        nonlocal voicemail_task, call_ending, pending_digit
        if not action:
            return
        if action in ("skip_voicemail", "mailbox_unavailable", "voicemail_detected"):
            call_ending = True
            voice_gate.block_voicemail()
            pending_digit = None
            for pending in (greeting_task, probe_task, dtmf_task, timeout_task, activation_task):
                if pending is not None and not pending.done():
                    pending.cancel()
            handle_answer_classification(AnswerDecision(AnswerType.VOICEMAIL, 0.9, "voicemail policy", True))
            if action == "voicemail_detected":
                voicemail_audio.reset()
                voicemail_task = asyncio.create_task(task.queue_frame(InterruptionFrame()))
                return
        if action == "recording_ready":
            action = voicemail.begin_message()
        if action == "play_message":
            voicemail_task = asyncio.create_task(play_voicemail())
        elif action in ("skip_voicemail", "mailbox_unavailable", "voicemail_timeout", "message_finished"):
            if voicemail_task is not None and not voicemail_task.done():
                voicemail_task.cancel()
            voicemail_task = asyncio.create_task(finish_voicemail(action))

    async def play_voicemail():
        await task.queue_frame(TTSSpeakFrame(text="Hello, this is an automated assistant calling on behalf of a healthcare provider. Please contact our office at your convenience. Thank you.", append_to_context=False))

    async def voicemail_watchdog():
        while True:
            await asyncio.sleep(0.1)
            voicemail_action(voicemail.tick())

    def observe_voicemail(text):
        if not voicemail_enabled:
            return False
        if voicemail.state != State.LISTENING:
            return True
        action = voicemail.observe(text, human_confirmed=human_policy.confirmed,
            ivr_active=ivr_processor.machine.state == IVRState.ACTION_PENDING or ivr_processor.detector.detect(text).is_ivr)
        voicemail_action(action)
        return bool(action)


    async def hold_watchdog():
        while True:
            await asyncio.sleep(0.25)
            hold_controller.tick()

    async def resume_conversation(text):
        if call_ending or hold_controller.blocked:
            return
        await task.queue_frames([LLMMessagesAppendFrame(
            messages=[{"role": "user", "content": text}], run_llm=True)])

    voice_activation_pending = False
    probe_task = None
    speech_active = False
    call_ending = False
    timeout_recoverable = False
    activation_task = None
    pre_human_hold = False

    claim_workflow = None
    termination = None
    termination_task = None
    business_outcome = None

    def on_completed_turn(turn):
        nonlocal voice_activation_pending, probe_task, activation_task, pre_human_hold
        if call_ending:
            return
        if human_policy.confirmed and call_mode == "outbound" and enable_outbound_voice:
            if claim_workflow is not None and not hold_controller.blocked:
                claim_workflow.authorization.observe(turn.text)
                claim_workflow.confirmation.observe_recipient(turn.text)
            if hold_controller.completed():
                resume_task = asyncio.create_task(resume_conversation(turn.text))
                hold_tasks.add(resume_task)
                resume_task.add_done_callback(hold_tasks.discard)
            return
        if ivr_processor.machine.state == IVRState.ACTION_PENDING:
            schedule_dtmf()
            return
        if ivr_processor.machine.state == IVRState.FAILED and not timeout_recoverable:
            return
        if ivr_processor.detector.detect(turn.text).is_ivr:
            return
        # Queue announcements after DTMF are not human hold requests.
        # Keep the existing human-hold controller and verification policy intact.
        if (call_mode == "outbound" and enable_outbound_voice
                and not human_policy.confirmed
                and queue_context_allowed(ivr_processor.machine.state.value, timeout_recoverable)):
            if is_queue_announcement(turn.text):
                if timeout_task is not None:
                    timeout_task.cancel()
                if probe_task is not None and not probe_task.done():
                    probe_task.cancel()
                if not pre_human_hold:
                    pre_human_hold = True
                    logger.info("[HOLD] pre-human queue detected after IVR")
                    event_sink.emit(CallEvent(call_id=call_id,
                        event_type=CallEventType.HOLD_STARTED,
                        payload={"reason": "post-IVR queue announcement"}))
                return
            if pre_human_hold and not (
                    human_policy.detector.detect(turn.text).is_candidate
                    or human_policy.is_short_greeting(turn.text)
                    or (human_policy.probe_sent and human_policy.is_probe_response(turn.text))):
                return
        if human_policy.consider(turn.text):
            if pre_human_hold:
                pre_human_hold = False
                logger.info("[HOLD] pre-human queue ended; human confirmed")
                event_sink.emit(CallEvent(call_id=call_id,
                    event_type=CallEventType.HOLD_ENDED,
                    payload={"reason": "human confirmed after queue"}))
            if timeout_task is not None:
                timeout_task.cancel()
            ivr_processor.machine.mark_human_connected()
            ivr_processor.ivr_fragments.clear()
            logger.info("[HUMAN] confirmed after conversational evidence; call_id={}", call_id)
            event_sink.emit(CallEvent(
                call_id=call_id,
                event_type=CallEventType.HUMAN_DETECTED,
                payload={"reason": "conversational evidence", "turn": turn.number},
            ))
            if call_mode == "outbound" and enable_outbound_voice:
                voice_gate.activate_human()
                voice_activation_pending = True
                if probe_task is not None and not probe_task.done():
                    probe_task.cancel()
                activation_task = asyncio.create_task(start_human_conversation(turn.text))
        elif (call_mode == "outbound" and enable_outbound_voice
              and not human_policy.confirmed
              and not human_policy.probe_sent
              and probe_context_allowed()):
            # A weak greeting such as "Hello?" must not deadlock the call.
            # Only probe after a completed turn, not on a raw VAD edge.
            evidence = human_policy.detector.detect(turn.text)
            # A short, standalone greeting is ambiguous, but deserves one
            # controlled response rather than leaving the caller in silence.
            if evidence.is_candidate or human_policy.is_short_greeting(turn.text):
                logger.info("[VOICE PROBE] scheduling after ambiguous turn={!r}", turn.text)
                if probe_task is not None and not probe_task.done():
                    probe_task.cancel()
                probe_task = asyncio.create_task(delayed_ambiguous_probe())

    def probe_context_allowed():
        return (ivr_processor.machine.state not in (IVRState.ACTION_PENDING, IVRState.HUMAN_CONNECTED)
                and (ivr_processor.machine.state != IVRState.FAILED or timeout_recoverable)
                and (answer_processor.current_type == AnswerType.UNKNOWN
                     or (answer_processor.current_type == AnswerType.IVR
                         and (ivr_processor.machine.state == IVRState.WAITING_FOR_NEXT_MENU or timeout_recoverable))))

    async def emit_probe(reason: str):
        # This is an introduction, NOT human confirmation.
        if (call_ending or speech_active or human_policy.confirmed
            or human_policy.probe_sent
            or not probe_context_allowed()):
            logger.info("[VOICE PROBE] suppressed reason={} speech_active={} answer={}",
                        reason, speech_active, answer_processor.current_type.value)
            return
        human_policy.mark_probe_sent()
        voice_gate.allow_one_probe()
        logger.info("[VOICE PROBE] sending reason={}", reason)
        context.add_message({"role": "user", "content": (
            "The outbound recipient may have answered but is not yet confirmed human. "
            "Give one brief introduction: you are the healthcare provider's AI assistant "
            "calling about an insurance claim. Ask whether you are speaking to a representative. "
            "Do not mention patient names, identifiers, or protected information. "
            "Do not claim you have verified who answered."
        )})
        await task.queue_frames([LLMRunFrame()])

    async def delayed_ambiguous_probe():
        try:
            await asyncio.sleep(1.5)
            if stream_started_event is not None:
                await stream_started_event.wait()
            await emit_probe("ambiguous_greeting")
        except asyncio.CancelledError:
            return

    def on_voice_speech_started():
        nonlocal speech_active, probe_task
        speech_active = True
        if claim_workflow is not None:
            claim_workflow.confirmation.confirmed = False
        if termination is not None:
            termination.reset()
        invalidate_dtmf()
        turn_coordinator.speech_started()
        if probe_task is not None and not probe_task.done():
            probe_task.cancel()

    def on_voice_speech_stopped():
        nonlocal speech_active
        speech_active = False
        turn_coordinator.speech_stopped()

    turn_coordinator = TurnCoordinator(on_turn=on_completed_turn)

    def on_final_transcript(text):
        if termination is not None and termination.pending:
            termination.reset()
        invalidate_dtmf()
        turn_coordinator.final_transcript(text)

    def on_answer(decision):
        human_policy.set_initial_answer(decision.answer_type)
        handle_answer_classification(decision)

    answer_processor = AnswerClassificationProcessor(
        on_classification=on_answer,
        on_final_transcript=on_final_transcript,
        on_voicemail_transcript=observe_voicemail if voicemail_enabled else None,
    )

    async def start_human_conversation(last_text: str):
        # The confirmed turn was intentionally blocked from the LLM by the gate.
        # Start with one explicit prompt, then let subsequent human turns flow normally.
        if stream_started_event is not None:
            await stream_started_event.wait()
        if not human_policy.confirmed:
            return
        if human_policy.probe_sent:
            prompt = (
                "You already introduced yourself and asked whether you are speaking "
                "with a representative. The recipient replied: " + repr(last_text)
                + ". Continue the conversation naturally, answering their question "
                "or asking the next appropriate question. Do not repeat your introduction. "
                "Do not disclose patient information before appropriate verification."
            )
        else:
            prompt = (
                "A live recipient appears to have answered. Their last words were: "
                + repr(last_text) + ". Briefly identify yourself as the healthcare "
                "provider's AI assistant and ask if this is a good time to discuss "
                "an insurance claim. Do not disclose patient information yet."
            )
        logger.info("[VOICE] activating Gemini after confirmed human")
        context.add_message({"role": "user", "content": prompt})
        await task.queue_frames([LLMRunFrame()])

    dtmf_task = None
    pending_digit = None
    menu_version = 0
    timeout_task = None


    async def send_dtmf_after_menu(digit: str, version: int):
        nonlocal pending_digit, timeout_task, timeout_recoverable, pre_human_hold

        try:
            # Wait for a pause after the most recent
            # recognized IVR menu instruction.
            await asyncio.sleep(2.5)

            if speech_active or turn_coordinator.active or turn_coordinator.fragments or version != menu_version or ivr_processor.machine.state != IVRState.ACTION_PENDING:
                return

            if stream_started_event is not None:
                await stream_started_event.wait()

            if call_ending or speech_active or turn_coordinator.active or turn_coordinator.fragments or version != menu_version or ivr_processor.machine.state != IVRState.ACTION_PENDING:
                return
            frame = make_dtmf_output_frame(digit)

            logger.info(
                "[DTMF] Submitting digit={} to Pipecat",
                digit,
            )

            pending_digit = None
            ivr_processor.ivr_fragments.clear()

            ivr_processor.machine.confirm_dtmf_sent()
            pre_human_hold = False
            voicemail.reset_menu()
            timeout_recoverable = False
            human_policy.human_turns = 0
            human_policy.strong_turns = 0
            human_policy.probe_sent = False
            if timeout_task is not None:
                timeout_task.cancel()
            timeout_task = asyncio.create_task(wait_for_next_menu())

            await task.queue_frames([frame])
            event_sink.emit(CallEvent(call_id=call_id, event_type=CallEventType.DTMF_QUEUED, payload={"digit": digit}))

            logger.info(
                "[DTMF] State updated to {}",
                ivr_processor.machine.state.value,
            )

            logger.info(
                "[DTMF] Digit={} queued; "
                "remote IVR recognition not yet confirmed",
                digit,
            )

        except asyncio.CancelledError:
            raise

        except Exception:
            logger.exception("[DTMF] Failed to queue digit={}", digit)


    async def wait_for_next_menu():
        nonlocal timeout_recoverable
        await asyncio.sleep(ivr_processor.machine.timeout_seconds)
        result = ivr_processor.machine.check_timeout()
        if result:
            timeout_recoverable = True
            logger.warning("[IVR] {}", result.reason)

    def invalidate_dtmf():
        nonlocal menu_version, dtmf_task
        menu_version += 1
        if (dtmf_task is not None and not dtmf_task.done()
                and ivr_processor.machine.state == IVRState.ACTION_PENDING):
            dtmf_task.cancel()
        dtmf_task = None

    def schedule_dtmf():
        nonlocal dtmf_task
        if (call_ending or speech_active or turn_coordinator.active
                or turn_coordinator.fragments or pending_digit is None
                or ivr_processor.machine.state != IVRState.ACTION_PENDING):
            return
        invalidate_dtmf()
        logger.info("[DTMF] Completed turn; waiting for quiet menu boundary")
        dtmf_task = asyncio.create_task(send_dtmf_after_menu(pending_digit, menu_version))

    def handle_ivr_result(action):
        nonlocal pending_digit, timeout_recoverable
        if action.action == "escalate":
            timeout_recoverable = False
            logger.warning("[IVR] {}", action.reason)
            return
        if action.action == "send_dtmf" and action.digit and pending_digit is None:
            pending_digit = action.digit
            logger.info("[DTMF] Selected digit={}; waiting for completed turn", pending_digit)


    ivr_processor = IVRProcessor(
        on_ivr_result=(
            handle_ivr_result
            if call_mode == "outbound"
            else None
        )
    )

    vad_analyzer = SileroVADAnalyzer(
        sample_rate=16000,
        params=VADParams(
            confidence=0.7,
            start_secs=0.2,
            stop_secs=0.5,
            min_volume=0.6,
        ),
    )
    
    vad_processor = VADProcessor(
        vad_analyzer=vad_analyzer,
    )
    
    speech_monitor = SpeechActivityMonitor(
        hybrid_controller=hybrid,
        energy_processor=energy,
        on_speech_started=(on_voice_speech_started if call_mode == "outbound" else None),
        on_speech_stopped=(on_voice_speech_stopped if call_mode == "outbound" else None),
    )

    llm = create_llm()
    tts = create_tts()
    claim_context = {}
    system_prompt = SYSTEM_PROMPT
    if demo_claim_enabled and call_mode == "outbound" and enable_outbound_voice and persistent_telemetry:
        from app.database.session import AsyncSessionLocal
        from app.services.claim_workflow import ClaimWorkflow
        from app.voice.llm.claim_tools import register_claim_tools, DEMO_PROMPT
        claim_workflow = ClaimWorkflow(call_id, AsyncSessionLocal,
            lambda: human_policy.confirmed and not call_ending and not hold_controller.blocked
                    and not (stream_stopped_event and stream_stopped_event.is_set()))
        from app.voice.processors.claim_playback import ClaimPlayback
        from app.voice.llm.termination import TerminationState
        termination = TerminationState()
        claim_workflow.request_end = lambda: (claim_workflow.allowed() and not speech_active and termination.request())
        claim_context["tools"] = register_claim_tools(
            llm, claim_workflow,
            telemetry=lambda kind, payload: event_sink.emit(
                CallEvent(call_id=call_id, event_type=kind, payload=payload)
            ),
        )
        system_prompt += "\n" + DEMO_PROMPT
    context = LLMContext(
        **claim_context,
        messages=[
            {
                "role": "system",
                "content": system_prompt,
            }
        ]
    )
    context_aggregator = LLMContextAggregatorPair(
        context,
        user_params=LLMUserAggregatorParams(
            user_turn_strategies=UserTurnStrategies(
                stop=[
                    SpeechTimeoutUserTurnStopStrategy(
                        user_speech_timeout=0.5,
                        wait_for_transcript=True,
                    )
                ]
            )
        ),
    )
    def persist_generated_response(text):
        if claim_workflow is not None:
            claim_workflow.confirmation.observe_readback(text)
        event_sink.emit(CallEvent(call_id=call_id, event_type=CallEventType.TRANSCRIPT,
            payload={"role": "assistant", "text": text, "source": "llm_generated"}))

    llm_logger = LLMResponseLogger(on_response=persist_generated_response if persistent_telemetry else None)
    latency_monitor = LatencyMonitor()
    language_voice_router = LanguageVoiceRouter()
    ivr_test_mode = call_mode == "outbound" and not enable_outbound_voice


    processors = [transport.input()]
    if voicemail_enabled:
        voicemail_audio = VoicemailAudio(voicemail, voicemail_action)
        processors.append(voicemail_audio)
    processors.extend([stt, transcript])
    if persistent_telemetry:
        from app.voice.processors.telemetry import TelemetryObserver
        processors.append(TelemetryObserver(call_id, event_sink, capture_user=True))
    
    if call_mode == "outbound":
        processors.append(answer_processor)
    
    processors.extend([
        ivr_processor,
        energy,
        vad_processor,
        speech_monitor,
    ])

    if not ivr_test_mode:
        if call_mode == "outbound":
            processors.append(voice_gate)
        processors.extend([
            context_aggregator.user(),
            llm,
            *([ClaimPlayback(termination, response_monitor=True)] if termination is not None else []),
            latency_monitor,
            llm_logger,
            language_voice_router,
            tts,
            context_aggregator.assistant(),
        ])

    if voicemail_enabled:
        processors.append(VoicemailPlayback(voicemail, voicemail_action))
    if persistent_telemetry:
        processors.append(TelemetryObserver(call_id, event_sink, capture_agent=True, capture_assistant_text=False))
    if termination is not None:
        processors.append(ClaimPlayback(termination))
    processors.append(transport.output())

    pipeline = Pipeline(processors)
    if call_mode not in ("inbound", "outbound"):
        raise ValueError(f"Unsupported call mode: {call_mode}")

    task = PipelineTask(
        pipeline,
        params=PipelineParams(
            audio_in_sample_rate=16000,
            enable_metrics=True,
        ),
    )
    
    async def outbound_greeting_timer():
        logger.info("[OUTBOUND DEBUG] Greeting timer task created")
        try:
            if stream_started_event is not None:
                logger.info(
                    "[OUTBOUND DEBUG] Waiting for Exotel start event"
                )
                await stream_started_event.wait()

            logger.info(
                "[OUTBOUND DEBUG] Stream started; "
                "waiting 3 seconds for speech or transcript"
            )

            # Wait briefly for either VAD speech detection
            # or Deepgram transcription activity.
            speech_waiter = asyncio.create_task(
                speech_monitor.first_speech_event.wait()
            )

            transcript_waiter = asyncio.create_task(
                ivr_processor.first_transcript_event.wait()
            )

            try:
                done, pending = await asyncio.wait(
                    [speech_waiter, transcript_waiter],
                    timeout=3.0,
                    return_when=asyncio.FIRST_COMPLETED,
                )

                if done:
                    logger.info(
                        "[OUTBOUND] Incoming speech/transcript detected; "
                        "automatic greeting cancelled"
                    )
                    return

                # Check again to reduce the chance of a race
                # at the timeout boundary.
                if (
                    speech_monitor.first_speech_event.is_set()
                    or ivr_processor.first_transcript_event.is_set()
                ):
                    logger.info(
                        "[OUTBOUND] Speech detected at timeout; "
                        "greeting cancelled"
                    )
                    return

                logger.info(
                    "[OUTBOUND] No incoming speech within 3 seconds; "
                    "triggering greeting"
                )

                await emit_probe("initial_silence")

            finally:
                for waiter in (speech_waiter, transcript_waiter):
                    if not waiter.done():
                        waiter.cancel()

                await asyncio.gather(
                    speech_waiter,
                    transcript_waiter,
                    return_exceptions=True,
                )

        except asyncio.CancelledError:
            logger.info(
                "[OUTBOUND DEBUG] Greeting timer cancelled"
            )
            raise

        except Exception:
            logger.exception(
                "[OUTBOUND DEBUG] Greeting timer failed"
            )


    runner = PipelineRunner()
    greeting_task = None
    hold_watchdog_task = None
    stop_watchdog_task = None

    async def stop_watchdog():
        await stream_stopped_event.wait()
        await task.cancel(reason="exotel_stream_stopped")

    async def termination_watchdog():
        nonlocal business_outcome, call_ending
        import time
        since = None
        ready_since = None
        while True:
            await asyncio.sleep(0.1)
            if not termination.pending:
                since = ready_since = None
                continue
            now = time.monotonic()
            if since is None:
                since = now
            if not claim_workflow.allowed() or speech_active or now - since > 20:
                logger.info("[CLAIM END] reset: allowed={} speech={} timeout={} evidence={}",
                            claim_workflow.allowed(), speech_active, now - since > 20, vars(termination))
                termination.reset()
                continue
            if not termination.ready:
                ready_since = None
                continue
            if ready_since is None:
                ready_since = now
            if now - ready_since >= 1.0:
                call_ending = True
                business_outcome = 'claim_followup_completed'
                logger.info('[CLAIM] Local goodbye playback finished; ending call')
                await task.cancel(reason=business_outcome)
                return

    try:
        if termination is not None:
            termination_task = asyncio.create_task(termination_watchdog())
        if stream_stopped_event is not None:
            stop_watchdog_task = asyncio.create_task(stop_watchdog())
        logger.info(
            "[OUTBOUND DEBUG] Pipeline call_mode={}",
            call_mode,
        )

        if call_mode == "outbound" and not ivr_test_mode:
            voicemail_watchdog_task = asyncio.create_task(voicemail_watchdog())
            hold_watchdog_task = asyncio.create_task(hold_watchdog())
            greeting_task = asyncio.create_task(
                outbound_greeting_timer()
            )

            logger.info(
                "[OUTBOUND DEBUG] Greeting task scheduled"
            )

        await runner.run(task)

    finally:
        call_ending = True
        if termination_task is not None:
            termination_task.cancel()
            await asyncio.gather(termination_task, return_exceptions=True)
        if stop_watchdog_task is not None:
            stop_watchdog_task.cancel()
            await asyncio.gather(stop_watchdog_task, return_exceptions=True)
        for pending in (voicemail_watchdog_task, voicemail_task):
            if pending is not None and not pending.done():
                pending.cancel()
                await asyncio.gather(pending, return_exceptions=True)
        if hold_watchdog_task is not None:
            hold_watchdog_task.cancel()
            await asyncio.gather(hold_watchdog_task, return_exceptions=True)
        pending_hold_tasks = list(hold_tasks)
        for hold_task in pending_hold_tasks:
            hold_task.cancel()
        await asyncio.gather(*pending_hold_tasks, return_exceptions=True)
        if activation_task is not None:
            activation_task.cancel()
            await asyncio.gather(activation_task, return_exceptions=True)
        if timeout_task is not None:
            timeout_task.cancel()
            await asyncio.gather(timeout_task, return_exceptions=True)
        if probe_task is not None:
            probe_task.cancel()
            await asyncio.gather(probe_task, return_exceptions=True)
        if greeting_task is not None:
            greeting_task.cancel()

            try:
                await greeting_task
            except asyncio.CancelledError:
                pass
            
        if dtmf_task is not None:
            dtmf_task.cancel()

            await asyncio.gather(
                dtmf_task,
                return_exceptions=True,
            )

        if call_mode == "outbound":
            await turn_coordinator.close()
        await task.cancel()

    return voicemail_outcome or business_outcome
