from loguru import logger

from pipecat.frames.frames import (
    Frame,
    TextFrame,
    LLMFullResponseStartFrame,
    LLMFullResponseEndFrame,
)
from pipecat.processors.frame_processor import (
    FrameProcessor,
    FrameDirection,
)


class LLMResponseLogger(FrameProcessor):
    def __init__(self, on_response=None, **kwargs):
        super().__init__(**kwargs)
        self.on_response = on_response
        self.chunks = []

    async def process_frame(self, frame: Frame, direction: FrameDirection):
        await super().process_frame(frame, direction)

        if isinstance(frame, LLMFullResponseStartFrame):
            self.chunks = []

        elif isinstance(frame, TextFrame):
            self.chunks.append(frame.text)

        elif isinstance(frame, LLMFullResponseEndFrame):
            response = "".join(self.chunks).strip()

            if response:
                logger.info("[GEMINI] {}", response)
                if self.on_response is not None and direction == FrameDirection.DOWNSTREAM:
                    self.on_response(response)

            self.chunks = []

        await self.push_frame(frame, direction)