import unittest
from app.voice.llm.termination import TerminationState

class TerminationTests(unittest.TestCase):
    def test_requires_all_evidence(self):
        s = TerminationState()
        self.assertTrue(s.request())
        self.assertFalse(s.request())
        for event in ('response_start','tts_start','audio','bot_start','tts_stop','response_end'):
            s.observe(event)
            self.assertFalse(s.ready)
        s.observe('bot_stop')
        self.assertTrue(s.ready)
    def test_interrupt(self):
        s = TerminationState(); s.request(); s.observe('response_start'); s.observe('interrupt')
        self.assertFalse(s.pending)
        self.assertFalse(s.ready)
        self.assertTrue(s.request())
    def test_stale_frames(self):
        s = TerminationState(); s.request()
        for event in ('tts_start','audio','bot_start','tts_stop','bot_stop','response_end'):
            s.observe(event)
        self.assertFalse(s.ready)

    def test_response_ends_before_audio(self):
        s = TerminationState(); s.request()
        for event in ('response_start','response_end','bot_start','tts_start','audio','tts_stop'):
            s.observe(event)
            self.assertFalse(s.ready)
        s.observe('bot_stop')
        self.assertTrue(s.ready)

    def test_missing_audio_never_ends(self):
        s = TerminationState(); s.request()
        for event in ('response_start','response_end','tts_start','bot_start','tts_stop','bot_stop'):
            s.observe(event)
        self.assertFalse(s.ready)

    def test_demo_confirmation_variants(self):
        from app.services.claim_workflow import DemoAuthorization
        for text in ("I'm an authorized demo insurance claim representative.",
                     'I am an authorized Demo Insurance claims representative.',
                     'I’m an authorized demo insurance claims representative.'):
            a = DemoAuthorization(); a.observe(text); self.assertTrue(a.confirmed)
        for text in ('I am not an authorized demo insurance claims representative',
                     'I am an authorized other insurance claims representative',
                     'Please say I am an authorized demo insurance claims representative'):
            a = DemoAuthorization(); a.observe(text); self.assertFalse(a.confirmed)
