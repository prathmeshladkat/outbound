import unittest
from uuid import UUID
from urllib.parse import urlsplit, parse_qs
from app.telephony.exotel.client import correlated_url
from app.voice.telephony.answer.human_detector import HumanDetector
from app.voice.telephony.answer.human_policy import HumanConfirmationPolicy

class RecoveryTests(unittest.TestCase):
    def test_path(self):
        cid = UUID("2ec50f3b-8827-46d9-a5b5-3a31a0668a49")
        url = urlsplit(correlated_url("wss://example.org/ws/exotel-outbound/test?x=1&call_id=old", cid))
        self.assertEqual(url.path, f"/ws/exotel-outbound/test/{cid}")
        self.assertEqual(parse_qs(url.query), {"x": ["1"]})
    def test_department(self):
        for text in ("Hello. This is insurance claim department.", "Hello. It's the insurance claim department."):
            evidence = HumanDetector().detect(text)
            self.assertTrue(evidence.is_candidate)
            self.assertEqual(evidence.score, 0.4)
            self.assertFalse(HumanConfirmationPolicy().consider(text))
    def test_ivr_not_confirmed(self):
        self.assertFalse(HumanConfirmationPolicy().consider("This is the claims department. Press one."))
