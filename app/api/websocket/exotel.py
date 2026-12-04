
import base64
import binascii
import json
from loguru import logger
import asyncio
import os
import secrets
from dotenv import load_dotenv

load_dotenv()

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.voice.telephony.audio_adapter import TelephonyAudioAdapter
from pipecat.transports.websocket.fastapi import (
    FastAPIWebsocketTransport,
    FastAPIWebsocketParams,
)

from app.voice.serializers.exotel import ExotelFrameSerializer
from app.voice.pipeline import run_transcription_pipeline
from app.voice.telephony.call_session import (CallSession, CallState)

router = APIRouter()


@router.websocket("/ws/exotel")
async def exotel_websocket(websocket: WebSocket):
    # Development-only endpoint.
    # Add provider authentication before exposing publicly.
    await websocket.accept()

    audio_adapter = TelephonyAudioAdapter()
    converted_audio_bytes = 0

    stream_sid = None
    call_sid = None
    media_chunks = 0
    audio_bytes = 0
    media_format = {}

    logger.info("[EXOTEL] WebSocket connected")

    try:
        while True:
            message = await websocket.receive_text()

            try:
                data = json.loads(message)
            except json.JSONDecodeError:
                logger.warning("[EXOTEL] Invalid JSON received")
                continue

            if not isinstance(data, dict):
                logger.warning("[EXOTEL] Expected JSON object")
                continue

            event = data.get("event")

            if event == "connected":
                logger.info("[EXOTEL] Connected event")

            elif event == "start":
                start = data.get("start") or {}

                stream_sid = (
                    start.get("stream_sid")
                    or data.get("stream_sid")
                )
                call_sid = start.get("call_sid")

                media_format = start.get("media_format") or {}

                logger.info(
                    "[EXOTEL] Stream started "
                    "stream_sid={} call_sid={} format={}",
                    stream_sid,
                    call_sid,
                    media_format,
                )

            elif event == "media":
                media = data.get("media") or {}
                payload = media.get("payload")

                if not isinstance(payload, str):
                    logger.warning("[EXOTEL] Missing media payload")
                    continue

                try:
                    audio = base64.b64decode(
                        payload,
                        validate=True,
                    )
                except (binascii.Error, ValueError):
                    logger.warning("[EXOTEL] Invalid base64 audio")
                    continue

                media_chunks += 1
                audio_bytes += len(audio)

                # Only convert streams that declare our test format.
                if (
                    media_format.get("encoding") == "audio/x-raw"
                    and int(media_format.get("sample_rate", 0)) == 8000
                    and int(media_format.get("bit_depth", 0)) == 16
                    and int(media_format.get("channels", 0)) == 1
                ):
                    audio_16khz = audio_adapter.to_16khz(audio)
                    converted_audio_bytes += len(audio_16khz)
                else:
                    logger.warning(
                        "[EXOTEL] Unsupported media format: {}",
                        media_format,
                    )
                    continue

                if media_chunks % 50 == 0:
                    logger.info(
                        "[EXOTEL] Received {} audio chunks, "
                        "{} bytes",
                        media_chunks,
                        audio_bytes,
                    )

                    logger.info(
                        "[EXOTEL] Converted audio bytes={}",
                        converted_audio_bytes,
                    )

                # Next step:
                # Decode/resample telephone audio and
                # forward it into Pipecat.

            elif event == "dtmf":
                dtmf = data.get("dtmf") or {}

                logger.info(
                    "[EXOTEL] DTMF digit={}",
                    dtmf.get("digit"),
                )

            elif event == "mark":
                logger.info(
                    "[EXOTEL] Mark received name={}",
                    (data.get("mark") or {}).get("name"),
                )
                

            elif event == "clear":
                logger.info("[EXOTEL] Clear event received")

            elif event == "stop":
                stop = data.get("stop") or {}

                logger.info(
                    "[EXOTEL] Stream stopped reason={}",
                    stop.get("reason"),
                )
                break

            else:
                logger.warning(
                    "[EXOTEL] Unknown event={}",
                    event,
                )

    except WebSocketDisconnect:
        logger.info("[EXOTEL] WebSocket disconnected")

    except Exception:
        logger.exception("[EXOTEL] WebSocket error")

    finally:
        logger.info(
            "[EXOTEL] Session finished "
            "call_sid={} chunks={} bytes={}",
            call_sid,
            media_chunks,
            audio_bytes,
        )

        try:
            await websocket.close()
        except RuntimeError:
            pass




@router.websocket("/ws/exotel-pipecat-test")
async def exotel_pipecat_test(websocket: WebSocket):
    logger.info("[EXOTEL TEST] Endpoint entered")

    await websocket.accept()

    logger.info("[EXOTEL TEST] WebSocket accepted")

    transport = FastAPIWebsocketTransport(
        websocket=websocket,
        params=FastAPIWebsocketParams(
            audio_in_enabled=True,
            audio_in_sample_rate=16000,
            audio_in_channels=1,

            audio_out_enabled=True,
            audio_out_sample_rate=24000,
            audio_out_channels=1,
            add_wav_header=False,

            serializer=ExotelFrameSerializer(),
        ),
    )

    logger.info("[EXOTEL TEST] Starting Pipecat")

    await run_transcription_pipeline(transport)

@router.websocket("/ws/exotel-live-probe/{token}")
async def exotel_live_probe(websocket: WebSocket, token: str):
    expected_token = os.environ.get("EXOTEL_PROBE_TOKEN")

    if not expected_token or not secrets.compare_digest(
        token, expected_token
    ):
        logger.warning("[EXOTEL AUTH] Invalid path token")
        await websocket.close(code=1008)
        return

    await websocket.accept()
    logger.info("[EXOTEL LIVE] WebSocket connected")

    try:
        for _ in range(5):
            message = await asyncio.wait_for(
                websocket.receive(),
                timeout=15,
            )

            if message["type"] == "websocket.disconnect":
                break

            if message.get("text"):
                try:
                    event = json.loads(message["text"])
                    if event.get("event") == "start":
                        start = event.get("start", {})

                        logger.info(
                            "[EXOTEL FORMAT] Media format: {}",
                            start.get("media_format"),
                        )

                    if event.get("event") == "media":
                        media = event.get("media", {})
    
                        logger.info(
                            "[EXOTEL FORMAT] Media keys: {}",
                            list(media.keys()),
                        )
    
                        payload = media.get("payload")
    
                        if payload:
                            import base64
    
                            audio = base64.b64decode(payload)
    
                            logger.info(
                                "[EXOTEL FORMAT] Audio bytes: {}",
                                len(audio),
                            )
                except json.JSONDecodeError:
                    logger.info("[EXOTEL LIVE] Non-JSON text")

            elif message.get("bytes") is not None:
                logger.info(
                    "[EXOTEL LIVE] Binary frame: {} bytes",
                    len(message["bytes"]),
                )

    except (asyncio.TimeoutError, WebSocketDisconnect):
        pass
    finally:
        logger.info("[EXOTEL LIVE] Connection ended")

async def handle_exotel_call(
    websocket: WebSocket,
    token: str,
    call_mode: str,
    path_call_id: str | None = None,
):
    expected_token = os.environ.get("EXOTEL_PROBE_TOKEN")

    if not expected_token or not secrets.compare_digest(
        token, expected_token
    ):
        logger.warning("[EXOTEL AGENT] Unauthorized connection")
        await websocket.close(code=1008)
        return

    from uuid import UUID
    from app.database.session import AsyncSessionLocal
    from app.database.models.call import Call
    from app.services.call_identity import bind_identity
    canonical_id = None
    demo_claim_enabled = False
    query_id = websocket.query_params.get("call_id")
    if path_call_id and query_id and path_call_id != query_id:
        await websocket.close(code=1008)
        return
    raw_id = path_call_id or query_id
    if raw_id and call_mode == "outbound":
        try:
            canonical_id = UUID(raw_id)
            async with AsyncSessionLocal() as db:
                row = await db.get(Call, canonical_id)
                if row is None or row.direction != "outbound":
                    raise ValueError("Unknown outbound call")
                from app.services.claim_workflow import DEMO_ID
                demo_claim_enabled = row.claim_id == DEMO_ID
        except ValueError:
            await websocket.close(code=1008)
            return
    session = CallSession(session_id=str(canonical_id)) if canonical_id else CallSession()
    from app.services.event_queue import AsyncEventSink
    from app.orchestration.call_manager import CallManager
    from app.voice.telephony.answer.models import CallEvent, CallEventType
    async def persist(event):
        async with AsyncSessionLocal() as db:
            await CallManager(db, websocket.app.state.redis).persist_event(event)
    sink = AsyncEventSink(persist) if canonical_id else None
    def emit(kind, **payload):
        if sink is not None:
            sink.emit(CallEvent(call_id=str(canonical_id), event_type=kind, payload=payload))
    identity_tasks = []
    stream_started_event = asyncio.Event()
    stream_stopped_event = asyncio.Event()
    terminal_emitted = False

    def handle_exotel_event(
        event: str,
        value: str | None,
    ):
        nonlocal terminal_emitted
        if event == "start":
            if not stream_started_event.is_set():
                emit(CallEventType.CALL_CONNECTED)
            stream_started_event.set()
            if canonical_id and not identity_tasks:
                identity_tasks.append(asyncio.create_task(bind_identity(
                    canonical_id, provider_sid=serializer.call_sid, stream_sid=value)))

            logger.info(
                "[OUTBOUND DEBUG] Stream event SET mode={} "
                "event_is_set={}",
                call_mode,
                stream_started_event.is_set(),
            )

            if session.state == CallState.CONNECTING:
                session.activate()
                

        elif event == "clear_requested":
            emit(CallEventType.AUDIO_CLEAR, source="exotel_serializer")

        elif event == "dtmf":
            logger.info(
                "[CALL {}] Key pressed: {}",
                session.session_id,
                value,
            )

        elif event == "stop":
            session.end(f"exotel_{value or 'unknown'}")
            if canonical_id and not terminal_emitted:
                reason = session.disconnect_reason
                kind = (CallEventType.CALL_COMPLETED if reason == "exotel_callended"
                        else CallEventType.CALL_DISCONNECTED)
                emit(kind, reason=reason, duration_seconds=session.duration_seconds)
                terminal_emitted = True
                stream_stopped_event.set()

            logger.info(
                "[CALL {}] Stream ended reason={}",
                session.session_id,
                session.disconnect_reason,
            )

    logger.info(
        "[CALL {}] Created state={} mode={}",
        session.session_id,
        session.state.value,
        call_mode,
    )

    disconnect_reason = "pipeline_completed"

    try:
        await websocket.accept()
        session.activate()

        logger.info(
            "[CALL {}] Connected state={}",
            session.session_id,
            session.state.value,
        )

        serializer = ExotelFrameSerializer(on_event=handle_exotel_event)
        transport = FastAPIWebsocketTransport(
            websocket=websocket,
            params=FastAPIWebsocketParams(
                audio_in_enabled=True,
                audio_in_sample_rate=16000,
                audio_in_channels=1,
                audio_out_enabled=True,
                audio_out_sample_rate=24000,
                audio_out_channels=1,
                add_wav_header=False,
                serializer=serializer,
            ),
        )

        logger.info(
            "[CALL {}] Starting Pipecat",
            session.session_id,
        )

        voicemail_outcome = await run_transcription_pipeline(
            transport,
            call_mode=call_mode,
            stream_started_event=stream_started_event,
            enable_outbound_voice=(call_mode == "outbound"),
            call_id=session.session_id,
            event_sink=sink,
            demo_claim_enabled=demo_claim_enabled,
            stream_stopped_event=stream_stopped_event if canonical_id else None,
        )
        if voicemail_outcome:
            disconnect_reason = voicemail_outcome
            try:
                await websocket.close()
            except RuntimeError:
                pass

    except asyncio.CancelledError:
        disconnect_reason = "task_cancelled"

        logger.warning(
            "[CALL {}] Pipeline task cancelled",
            session.session_id,
        )
        raise

    except WebSocketDisconnect as exc:
        disconnect_reason = f"websocket_disconnect_{exc.code}"

        logger.info(
            "[CALL {}] WebSocket disconnected code={}",
            session.session_id,
            exc.code,
        )

    except Exception:
        disconnect_reason = "pipeline_error"

        logger.exception(
            "[CALL {}] Pipeline failed",
            session.session_id,
        )

    finally:
        if identity_tasks:
            results = await asyncio.gather(*identity_tasks, return_exceptions=True)
            if any(isinstance(result, BaseException) for result in results):
                logger.error("Call identity binding failed for {}", session.session_id)
        session.end(disconnect_reason)
        if sink is not None:
            reason = session.disconnect_reason or disconnect_reason
            kind = (CallEventType.CALL_FAILED if reason == "pipeline_error" else
                    CallEventType.CALL_COMPLETED if reason in ("skip_voicemail", "message_finished", "mailbox_unavailable", "voicemail_timeout", "exotel_callended", "claim_followup_completed") else
                    CallEventType.CALL_DISCONNECTED)
            if not terminal_emitted:
                emit(kind, reason=reason, duration_seconds=session.duration_seconds)
            await sink.close()

        logger.info(
            "[CALL {}] Ended state={} reason={} duration={:.2f}s",
            session.session_id,
            session.state.value,
            session.disconnect_reason,
            session.duration_seconds,
        )


@router.websocket("/ws/exotel-live/{token}")
async def exotel_live_agent(
    websocket: WebSocket,
    token: str,
):
    await handle_exotel_call(
        websocket,
        token,
        call_mode="inbound",
    )
@router.websocket("/ws/exotel-outbound/{token}")
async def exotel_outbound_agent(
    websocket: WebSocket,
    token: str,
):
    await handle_exotel_call(
        websocket,
        token,
        call_mode="outbound",
    )

@router.websocket("/ws/exotel-outbound/{token}/{call_id}")
async def exotel_correlated_outbound_agent(websocket: WebSocket, token: str, call_id: str):
    await handle_exotel_call(websocket, token, call_mode="outbound", path_call_id=call_id)
