import unittest
from unittest.mock import AsyncMock, patch

from pipecat.frames.frames import (
    TranscriptionFrame,
    InterimTranscriptionFrame,
    VADUserStartedSpeakingFrame,
    VADUserStoppedSpeakingFrame,
    LLMRunFrame,
    LLMMessagesAppendFrame,
    TTSSpeakFrame,
    EndFrame,
)

from pipecat.processors.frame_processor import (
    FrameProcessor,
    FrameDirection,
)

from app.voice.processors.outbound_voice_gate import (
    OutboundVoiceGate,
)


class TestVoicemailGate(unittest.IsolatedAsyncioTestCase):

    async def asyncSetUp(self):
        self.gate = OutboundVoiceGate()

        self.base_patch = patch.object(
            FrameProcessor,
            "process_frame",
            new_callable=AsyncMock,
        )
        self.base_patch.start()
        self.addCleanup(self.base_patch.stop)

        self.gate.push_frame = AsyncMock()

    async def send(self, frame, forwarded):
        self.gate.push_frame.reset_mock()

        await self.gate.process_frame(
            frame,
            FrameDirection.DOWNSTREAM,
        )

        if forwarded:
            self.gate.push_frame.assert_awaited_once_with(
                frame,
                FrameDirection.DOWNSTREAM,
            )
        else:
            self.gate.push_frame.assert_not_awaited()

    async def test_voicemail_blocks_transcript(self):
        self.gate.block_voicemail()

        await self.send(
            TranscriptionFrame(
                text="Please leave a message",
                user_id="remote",
                timestamp="0",
            ),
            forwarded=False,
        )

    async def test_voicemail_blocks_interim(self):
        self.gate.block_voicemail()

        await self.send(
            InterimTranscriptionFrame(
                text="Leave a message",
                user_id="remote",
                timestamp="0",
            ),
            forwarded=False,
        )

    async def test_voicemail_blocks_llm(self):
        self.gate.block_voicemail()

        await self.send(
            LLMRunFrame(),
            forwarded=False,
        )

    async def test_pending_probe_blocked(self):
        self.gate.allow_one_probe()
        self.gate.block_voicemail()

        await self.send(
            LLMRunFrame(),
            forwarded=False,
        )

    async def test_new_probe_blocked(self):
        self.gate.block_voicemail()
        self.gate.allow_one_probe()

        await self.send(
            LLMRunFrame(),
            forwarded=False,
        )

    async def test_voicemail_blocks_context_append(self):
        self.gate.block_voicemail()

        await self.send(
            LLMMessagesAppendFrame(
                messages=[
                    {
                        "role": "user",
                        "content": "Recorded greeting",
                    }
                ],
                run_llm=True,
            ),
            forwarded=False,
        )

    async def test_voicemail_blocks_vad(self):
        self.gate.block_voicemail()

        await self.send(
            VADUserStartedSpeakingFrame(),
            forwarded=False,
        )

        await self.send(
            VADUserStoppedSpeakingFrame(),
            forwarded=False,
        )

    async def test_direct_tts_allowed(self):
        self.gate.block_voicemail()

        await self.send(
            TTSSpeakFrame(
                text="Please contact our office.",
                append_to_context=False,
            ),
            forwarded=True,
        )

    async def test_end_frame_allowed(self):
        self.gate.block_voicemail()

        await self.send(
            EndFrame(),
            forwarded=True,
        )

    async def test_normal_human_conversation(self):
        self.gate.activate_human()

        await self.send(
            TranscriptionFrame(
                text="Your claim is under review.",
                user_id="remote",
                timestamp="0",
            ),
            forwarded=True,
        )

    async def test_human_activation_cannot_unblock_voicemail(self):
        self.gate.block_voicemail()
        self.gate.activate_human()

        await self.send(
            LLMRunFrame(),
            forwarded=False,
        )


if __name__ == "__main__":
    unittest.main()