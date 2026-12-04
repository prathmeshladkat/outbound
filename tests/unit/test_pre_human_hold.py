import unittest
from app.voice.telephony.hold.pre_human import is_queue_announcement
from app.orchestration.event_policy import event_target
from app.orchestration.states import CallState as S

class QueueTests(unittest.TestCase):
    def test_call2(self):
        self.assertTrue(is_queue_announcement('All our representative are correct, a b d. Stay on the line. Your call will be answered by the next available representative.'))
        self.assertTrue(is_queue_announcement('Thank you for your patience. Please continue to hold.'))
    def test_negative(self):
        for text in ('Please hold', 'Thank you for your patience', 'Your claim is on hold', 'For claim status, press 1', 'Hello. How can I help you?', 'Do not continue to hold'):
            with self.subTest(text=text): self.assertFalse(is_queue_announcement(text))
    def test_state(self):
        self.assertEqual(event_target(S.IVR_NAVIGATION, 'hold.started'), S.HOLD)
        self.assertEqual(event_target(S.HOLD, 'hold.started'), S.HOLD)
        self.assertEqual(event_target(S.HOLD, 'hold.ended'), S.HUMAN_CONNECTED)
        self.assertEqual(event_target(S.HOLD, 'dtmf.queued'), S.IVR_NAVIGATION)
        self.assertEqual(event_target(S.HOLD, 'voicemail.detected'), S.VOICEMAIL)
        self.assertEqual(event_target(S.HUMAN_CONNECTED, 'hold.started'), S.HOLD)
        self.assertEqual(event_target(S.COMPLETED, 'hold.started'), S.COMPLETED)
