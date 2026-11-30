import unittest
from app.voice.telephony.ivr.detector import IVRDetector
from app.voice.telephony.ivr.normalizer import IVRTextNormalizer
from app.voice.telephony.ivr.state import IVRStateMachine

class ProviderRoutingTests(unittest.TestCase):
    def test_options(self):
        for text, expected in [
            ("For member services, press 1.", None),
            ("For provider services, press 2.", "2"),
            ("Press two for provider services.", "2"),
            ("For insurance claims, press 2.", "2"),
            ("For claim status, press 1.", "1"),
            ("For existing claim, press 1.", "1"),
            ("For general inquiries, press 3.", None),
            ("For provider services enrollment, press 4.", None),
            ("For provider services, press 2. For claim status, press 1.", "1"),
            ("For provider services, press 2. For insurance claims, press 3.", "3"),
        ]:
            with self.subTest(text=text):
                self.assertEqual(IVRDetector().detect(text).selected_digit, expected)

    def test_live_fragments(self):
        fragments = ["Thank you for calling Star Insurance.", "For member services,", "press 1.", "For provider services, press 2.", "For general inquiries, press 3."]
        detector, machine = IVRDetector(), IVRStateMachine()
        for i, expected in enumerate([None, None, None, "2", "2"]):
            text = IVRTextNormalizer.normalize(" ".join(fragments[:i+1]))
            decision = detector.detect(text)
            self.assertEqual(decision.selected_digit, expected)
            action = machine.process(text, decision)
            self.assertEqual(action.action, "send_dtmf" if i == 3 else "wait")
        machine.confirm_dtmf_sent()
        text = "For claim status, press 1."
        self.assertEqual(machine.process(text, detector.detect(text)).digit, "1")
        machine.confirm_dtmf_sent()
        self.assertEqual(machine.menu_depth, 2)
