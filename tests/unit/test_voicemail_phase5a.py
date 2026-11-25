import unittest
from app.voice.telephony.voicemail.policy import Policy, State, VoicemailMachine


class VoicemailTests(unittest.TestCase):
    def setUp(self):
        self.now = 0
        self.m = VoicemailMachine(Policy.LEAVE_MESSAGE, clock=lambda: self.now)

    def confirm(self):
        self.assertEqual(self.m.observe('Please leave a message after the beep'), 'voicemail_detected')

    def test_skip(self):
        m = VoicemailMachine()
        self.assertEqual(m.observe('You have reached voicemail'), 'skip_voicemail')
        self.assertEqual(m.state, State.FINISHED)
        self.assertIsNone(m.observe('You have reached voicemail'))

    def test_split(self):
        self.assertIsNone(self.m.observe('Please leave a message'))
        self.assertEqual(self.m.observe('after the tone'), 'voicemail_detected')

    def test_human(self):
        self.assertIsNone(self.m.observe('Hello, how can I help?'))
        self.assertIsNone(self.m.observe('Please leave a message after the beep', human_confirmed=True))

    def test_ivr(self):
        self.assertIsNone(self.m.observe('Press 2 to leave a message after the beep'))
        self.m.reset_menu()
        self.confirm()

    def test_ivr_guard(self):
        self.assertIsNone(self.m.observe('You have reached voicemail', ivr_active=True))
        self.confirm()

    def test_human_offer(self):
        self.assertIsNone(self.m.observe('Would you like to leave a message?'))

    def test_negation(self):
        self.assertIsNone(self.m.observe('Do not leave a message after the beep'))

    def test_beep_before_confirmation(self):
        self.assertIsNone(self.m.beep())

    def test_message_once(self):
        self.confirm()
        self.assertEqual(self.m.beep(), 'recording_ready')
        self.assertIsNone(self.m.beep())
        self.assertEqual(self.m.begin_message(), 'play_message')
        self.assertIsNone(self.m.begin_message())
        self.assertEqual(self.m.playback_finished(), 'message_finished')
        self.assertIsNone(self.m.playback_finished())

    def test_timeout(self):
        self.confirm()
        self.now = 21
        self.assertEqual(self.m.tick(), 'voicemail_timeout')
        self.assertIsNone(self.m.tick())
        self.assertIsNone(self.m.beep())

    def test_late_beep(self):
        self.confirm()
        self.now = 21
        self.assertEqual(self.m.beep(), 'voicemail_timeout')

    def test_playback_timeout(self):
        self.confirm()
        self.m.beep()
        self.m.begin_message()
        self.now = 21
        self.assertEqual(self.m.tick(), 'voicemail_timeout')

    def test_empty(self):
        self.assertIsNone(self.m.observe(' '))

    def test_mailbox_full_detection(self):
        self.assertEqual(self.m.observe('The mailbox is full'), 'mailbox_unavailable')
