import unittest
from app.voice.telephony.answer.human_policy import HumanConfirmationPolicy
from app.voice.telephony.answer.models import AnswerType

class GreetingProbeTests(unittest.TestCase):
    def test_named_greeting(self):
        for text in ('Thank you for calling the insurance claims department. This is John speaking.', 'Is John speaking.', 'Hello.'):
            p = HumanConfirmationPolicy()
            self.assertTrue(p.should_probe(text))
            self.assertFalse(p.confirmed)
            self.assertEqual(p.human_turns, 0)

    def test_automated_announcements(self):
        for text in ('Thank you for calling.', 'This is John speaking. Press 2.', 'Hello. Please hold.', 'Hello. All our representatives are currently busy.', 'Hello. Please leave your name.', 'Hello. You have reached my voicemail.', 'Hello. We are currently unavailable.'):
            with self.subTest(text=text):
                self.assertFalse(HumanConfirmationPolicy().should_probe(text))

    def test_single_probe(self):
        p = HumanConfirmationPolicy()
        p.mark_probe_sent()
        self.assertFalse(p.should_probe('This is John speaking.'))

    def test_voicemail_state(self):
        p = HumanConfirmationPolicy()
        p.set_initial_answer(AnswerType.VOICEMAIL)
        self.assertFalse(p.should_probe('Hello.'))
