import unittest
from app.voice.telephony.answer.classifier import AnswerClassifier
from app.voice.telephony.answer.models import AnswerType
from app.voice.telephony.voicemail.policy import VoicemailMachine, State

class IntegrationPolicyTests(unittest.TestCase):
    def test_legacy_unchanged(self):
        self.assertEqual(AnswerClassifier().classify('leave a message').answer_type, AnswerType.VOICEMAIL)
    def test_new_classifier_does_not_lock(self):
        self.assertEqual(AnswerClassifier().classify('leave a message', allow_voicemail=False).answer_type, AnswerType.UNKNOWN)
    def test_ivr_priority(self):
        self.assertEqual(AnswerClassifier().classify('press 2 to leave a message', allow_voicemail=False).answer_type, AnswerType.IVR)
    def test_after_menu(self):
        m = VoicemailMachine()
        self.assertIsNone(m.observe('press 2 to leave a message', ivr_active=True))
        m.reset_menu()
        self.assertEqual(m.observe('please leave a message after the beep'), 'skip_voicemail')
        self.assertEqual(m.state, State.FINISHED)
    def test_confirmed_human(self):
        self.assertIsNone(VoicemailMachine().observe('leave a message after the beep', human_confirmed=True))
