from pipecat.frames.frames import (InputAudioRawFrame, TTSStartedFrame, TTSStoppedFrame,
    BotStartedSpeakingFrame, BotStoppedSpeakingFrame)
from pipecat.processors.frame_processor import FrameProcessor, FrameDirection
from app.voice.telephony.voicemail.policy import State
from app.voice.telephony.voicemail.beep import BeepDetector

class VoicemailAudio(FrameProcessor):
    def __init__(self, machine, action, **kwargs):
        super().__init__(**kwargs)
        self.machine, self.action = machine, action
        self.detector = BeepDetector()

    def reset(self):
        self.detector.reset()

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        if direction == FrameDirection.DOWNSTREAM and isinstance(frame, InputAudioRawFrame) and self.machine.state == State.CONFIRMED:
            if frame.num_channels == 1 and frame.sample_rate in (8000, 16000):
                if self.detector.rate != frame.sample_rate:
                    self.detector = BeepDetector(frame.sample_rate)
                if self.detector.feed(frame.audio):
                    self.action(self.machine.beep())
        await self.push_frame(frame, direction)

class VoicemailPlayback(FrameProcessor):
    def __init__(self, machine, action, **kwargs):
        super().__init__(**kwargs)
        self.machine, self.action = machine, action
        self.started = self.stopped = self.bot_started = self.bot_stopped = False

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        if self.machine.state == State.MESSAGE_PENDING:
            if direction == FrameDirection.DOWNSTREAM:
                if isinstance(frame, TTSStartedFrame): self.started = True
                if isinstance(frame, TTSStoppedFrame) and self.started: self.stopped = True
            elif direction == FrameDirection.UPSTREAM and self.started:
                if isinstance(frame, BotStartedSpeakingFrame): self.bot_started = True
                if isinstance(frame, BotStoppedSpeakingFrame) and self.bot_started: self.bot_stopped = True
        await self.push_frame(frame, direction)
        if self.machine.state == State.MESSAGE_PENDING and self.stopped and self.bot_stopped:
            self.action(self.machine.playback_finished())
