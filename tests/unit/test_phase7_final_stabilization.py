import unittest
from app.services.claim_workflow import FollowupConfirmation, validate_followup
from app.voice.telephony.hold.pre_human import queue_context_allowed, is_queue_announcement

class StabilizationTests(unittest.TestCase):
    def setUp(self):
        self.c = FollowupConfirmation()
        self.v = validate_followup({'claim_status':'under_review','reference_number':'12976'})
    def test_timeout(self):
        self.assertTrue(queue_context_allowed('failed', True))
        self.assertFalse(queue_context_allowed('failed', False))
        self.assertTrue(queue_context_allowed('waiting_for_next_menu', False))
        self.assertFalse(queue_context_allowed('action_pending', True))
        self.assertTrue(is_queue_announcement('Please continue to hold. Your call will be answered.'))
    def test_no_readback(self):
        self.c.stage(self.v)
        self.c.observe_recipient('I confirm the follow up')
        self.assertFalse(self.c.permits(self.v))
    def test_exact_values(self):
        self.c.observe_readback(self.c.stage(self.v))
        self.c.observe_recipient('I confirm the follow up.')
        self.assertTrue(self.c.permits(self.v))
        self.assertFalse(self.c.permits(dict(self.v, reference_number='999')))
    def test_correction(self):
        self.c.observe_readback(self.c.stage(self.v))
        self.c.observe_recipient('No, the reference is wrong')
        self.c.observe_recipient('I confirm the follow up')
        self.assertFalse(self.c.permits(self.v))
    def test_restage(self):
        self.c.observe_readback(self.c.stage(self.v))
        self.c.observe_recipient('I confirm the follow up')
        self.c.stage(self.v)
        self.assertFalse(self.c.permits(self.v))
    def test_wrong_readback(self):
        self.c.observe_readback(self.c.stage(self.v).replace('12976','999'))
        self.c.observe_recipient('I confirm the follow up')
        self.assertFalse(self.c.permits(self.v))
