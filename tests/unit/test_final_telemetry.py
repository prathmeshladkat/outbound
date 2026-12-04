import json
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

from pipecat.frames.frames import InterruptionFrame
from app.voice.serializers.exotel import ExotelFrameSerializer
from app.voice.llm.claim_tools import register_claim_tools
from app.voice.telephony.answer.models import CallEventType


class FinalTelemetryTests(unittest.IsolatedAsyncioTestCase):
    async def test_clear_request(self):
        callback = Mock()
        serializer = ExotelFrameSerializer(on_event=callback)
        self.assertIsNone(await serializer.serialize(InterruptionFrame()))
        callback.assert_not_called()
        serializer.stream_sid = "test"
        self.assertEqual(json.loads(await serializer.serialize(InterruptionFrame())),
                         {"event": "clear", "stream_sid": "test"})
        callback.assert_called_once_with("clear_requested", None)

    async def test_clear_callback_failure(self):
        serializer = ExotelFrameSerializer(on_event=Mock(side_effect=RuntimeError))
        serializer.stream_sid = "test"
        self.assertEqual(json.loads(await serializer.serialize(InterruptionFrame()))["event"], "clear")

    async def test_tool_results(self):
        for ok in (True, False):
            llm = Mock()
            workflow = SimpleNamespace(execute=AsyncMock(return_value={"ok": ok, "private": "secret"}))
            telemetry = Mock()
            register_claim_tools(llm, workflow, telemetry=telemetry)
            handler = llm.register_function.call_args_list[0].args[1]
            params = SimpleNamespace(function_name="get_claim_details", arguments={"private": "secret"}, result_callback=AsyncMock())
            await handler(params)
            first, second = [c.args for c in telemetry.call_args_list]
            self.assertEqual(first[0], CallEventType.TOOL_INVOKED)
            self.assertEqual(second[0], CallEventType.TOOL_RESULT)
            self.assertEqual(first[1]["invocation_id"], second[1]["invocation_id"])
            self.assertIs(second[1]["ok"], ok)
            self.assertGreaterEqual(second[1]["duration_ms"], 0)
            self.assertNotIn("secret", str(telemetry.call_args_list))
            params.result_callback.assert_awaited_once_with({"ok": ok, "private": "secret"})

    async def test_tool_telemetry_failure(self):
        llm = Mock()
        workflow = SimpleNamespace(execute=AsyncMock(return_value={"ok": True}))
        register_claim_tools(llm, workflow, telemetry=Mock(side_effect=RuntimeError))
        handler = llm.register_function.call_args_list[0].args[1]
        params = SimpleNamespace(function_name="get_claim_details", arguments={}, result_callback=AsyncMock())
        await handler(params)
        params.result_callback.assert_awaited_once_with({"ok": True})
