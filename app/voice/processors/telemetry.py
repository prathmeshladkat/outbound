from pipecat.frames.frames import TranscriptionFrame, TTSTextFrame, MetricsFrame, InterruptionFrame
from pipecat.processors.frame_processor import FrameProcessor, FrameDirection
from app.voice.telephony.answer.models import CallEvent, CallEventType
from app.services.telemetry import metric_payload

class TelemetryObserver(FrameProcessor):
    def __init__(self, call_id, sink, *, capture_user=False, capture_agent=False, capture_assistant_text=True):
        super().__init__()
        self.call_id, self.sink = call_id, sink
        self.capture_user, self.capture_agent = capture_user, capture_agent
        self.capture_assistant_text = capture_assistant_text

    def emit(self, kind, payload):
        self.sink.emit(CallEvent(call_id=self.call_id, event_type=kind, payload=payload))

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        if direction == FrameDirection.DOWNSTREAM:
            if self.capture_user and isinstance(frame, TranscriptionFrame) and frame.text.strip():
                self.emit(CallEventType.TRANSCRIPT, {'role':'remote', 'text':frame.text})
            if self.capture_agent and self.capture_assistant_text and isinstance(frame, TTSTextFrame) and frame.text.strip():
                self.emit(CallEventType.TRANSCRIPT, {'role':'assistant', 'text':frame.text})
            if self.capture_agent and isinstance(frame, InterruptionFrame):
                try:
                    self.emit(CallEventType.INTERRUPTION, {"source": "downstream_frame"})
                except Exception:
                    pass  # Telemetry must not prevent interruption propagation.
            if self.capture_agent and isinstance(frame, MetricsFrame):
                for item in frame.data:
                    payload = metric_payload(item)
                    if payload is not None:
                        self.emit(CallEventType.METRIC, payload)
        await self.push_frame(frame, direction)
