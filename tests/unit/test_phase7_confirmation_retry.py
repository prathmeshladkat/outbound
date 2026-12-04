import unittest
from app.services.claim_workflow import FollowupConfirmation, validate_followup

class ConfirmationRetryTests(unittest.TestCase):
    def setUp(self):
        self.c = FollowupConfirmation()
        self.v = validate_followup({'claim_status':'under_review','reference_number':'12978'})
        self.c.observe_readback(self.c.stage(self.v))
    def test_live_sequence(self):
        phrases = ['I confirmed the follow-up.']*3 + ['I confirm the follow.'] + ['I confirmed the follow-up.']*2 + ['I confirm the follow-up.']*2
        for i, phrase in enumerate(phrases):
            self.c.confirmed = False  # existing speech-start callback
            self.c.observe_recipient(phrase)
            self.assertEqual(self.c.permits(self.v), i != 3)
    def test_partial_retry(self):
        self.c.observe_recipient('I confirm the follow.')
        self.assertFalse(self.c.permits(self.v))
        self.assertEqual(self.c.recovery(), 'wait_for_confirmation')
        self.c.observe_recipient('I confirmed the follow-up.')
        self.assertTrue(self.c.permits(self.v))
    def test_correction(self):
        self.c.observe_recipient('Actually reference is 12979')
        self.c.observe_recipient('I confirmed the follow-up.')
        self.assertFalse(self.c.permits(self.v))
        self.assertEqual(self.c.recovery(), 'repeat_readback')
    def test_negation_and_extra_words(self):
        for phrase in ['I do not confirm the follow up', 'I confirm the follow up but reference is wrong', 'Did I confirm the follow up?']:
            self.c.observe_readback(self.c.readback)
            self.c.observe_recipient(phrase)
            self.assertFalse(self.c.permits(self.v))
    def test_exact_values(self):
        self.c.observe_recipient('I confirmed the follow-up.')
        self.assertFalse(self.c.permits(dict(self.v, reference_number='12976')))
    def test_retry_guidance(self):
        for _ in range(2): self.c.observe_recipient('I confirm the follow.')
        self.assertEqual(self.c.recovery(), 'repeat_readback')
        self.c.observe_readback(self.c.readback)
        self.assertEqual(self.c.recovery(), 'wait_for_confirmation')
    def test_unknown_fails_closed(self):
        self.c.observe_recipient('12979')
        self.c.observe_recipient('I confirm the follow up')
        self.assertFalse(self.c.permits(self.v))
