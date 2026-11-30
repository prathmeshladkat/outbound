import asyncio
import unittest
from types import SimpleNamespace
from app.orchestration.states import CallState as S
from app.orchestration.event_policy import event_target
from app.orchestration.state_machine import validate_transition, InvalidTransitionError
from app.services.event_queue import AsyncEventSink

class PolicyTests(unittest.TestCase):
    def test_lifecycle(self):
        state = S.INITIATED
        for kind, expected in [('call.connected', S.ANSWERED), ('ivr.detected', S.IVR_DETECTED), ('dtmf.queued', S.IVR_NAVIGATION), ('human.detected', S.HUMAN_CONNECTED), ('hold.started', S.HOLD), ('hold.ended', S.HUMAN_CONNECTED), ('call.completed', S.COMPLETED)]:
            state = event_target(state, kind)
            self.assertEqual(state, expected)
    def test_stale(self):
        self.assertEqual(event_target(S.HUMAN_CONNECTED, 'ivr.detected'), S.HUMAN_CONNECTED)
        self.assertEqual(event_target(S.COMPLETED, 'call.failed'), S.COMPLETED)
        self.assertEqual(event_target(S.ANSWERED, 'hold.ended'), S.ANSWERED)
    def test_duplicate(self):
        validate_transition(S.COMPLETED, S.COMPLETED)
        with self.assertRaises(InvalidTransitionError):
            validate_transition(S.COMPLETED, S.ANSWERED)
    def test_voicemail(self):
        self.assertEqual(event_target(S.ANSWERED, 'voicemail.detected'), S.VOICEMAIL)
        self.assertEqual(event_target(S.VOICEMAIL, 'call.completed'), S.COMPLETED)
    def test_failure(self):
        for state in (S.INITIATED, S.ANSWERED, S.HUMAN_CONNECTED, S.VOICEMAIL):
            self.assertEqual(event_target(state, 'call.failed'), S.FAILED)

class QueueTests(unittest.IsolatedAsyncioTestCase):
    async def test_order_retry(self):
        seen = []
        attempts = 0
        async def persist(e):
            nonlocal attempts
            attempts += 1
            if attempts == 1:
                raise RuntimeError('transient')
            seen.append(e.event_id)
        sink = AsyncEventSink(persist)
        for i in range(3):
            sink.emit(SimpleNamespace(event_id=i))
        await sink.close()
        self.assertEqual(seen, [0, 1, 2])
        self.assertEqual(attempts, 4)
        self.assertEqual(sink.failed, 0)
    async def test_overflow(self):
        async def persist(e): pass
        sink = AsyncEventSink(persist, capacity=1)
        sink.emit(SimpleNamespace(event_id=1))
        sink.emit(SimpleNamespace(event_id=2))
        await sink.close()
        self.assertEqual(sink.dropped, 1)
