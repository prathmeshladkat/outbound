from pipecat.frames.frames import (LLMFullResponseStartFrame, LLMFullResponseEndFrame,
    TTSStartedFrame, TTSStoppedFrame, BotStartedSpeakingFrame, BotStoppedSpeakingFrame,
    OutputAudioRawFrame, InterruptionFrame)
from pipecat.processors.frame_processor import FrameProcessor, FrameDirection
from loguru import logger

class ClaimPlayback(FrameProcessor):
    def __init__(self, state, *, response_monitor=False, **kwargs):
        super().__init__(**kwargs)
        self.state = state
        self.response_monitor = response_monitor

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        event = None
        if isinstance(frame, InterruptionFrame):
            event = 'interrupt'
        elif self.response_monitor:
            if direction == FrameDirection.DOWNSTREAM:
                if isinstance(frame, LLMFullResponseStartFrame): event = 'response_start'
                elif isinstance(frame, LLMFullResponseEndFrame): event = 'response_end'
        elif direction == FrameDirection.DOWNSTREAM:
            for cls, name in ((TTSStartedFrame,'tts_start'), (TTSStoppedFrame,'tts_stop'),
                              (OutputAudioRawFrame,'audio')):
                if isinstance(frame, cls):
                    event = name
                    break
        elif direction == FrameDirection.UPSTREAM:
            if isinstance(frame, BotStartedSpeakingFrame): event = 'bot_start'
            elif isinstance(frame, BotStoppedSpeakingFrame): event = 'bot_stop'
        if event:
            pending = self.state.pending
            self.state.observe(event)
            if pending and event != 'audio':
                logger.info('[CLAIM END] event={} ready={}', event, self.state.ready)
        await self.push_frame(frame, direction)
