import unittest
from app.voice.telephony.answer.human_policy import HumanConfirmationPolicy
from app.voice.telephony.answer.models import AnswerType

class ProbeRegression(unittest.TestCase):
    def policy(self):
        p = HumanConfirmationPolicy()
        self.assertFalse(p.consider("Hello, this is insurance claim department. How can I help you today?"))
        p.mark_probe_sent()
        return p

    def test_call_1a(self):
        self.assertTrue(self.policy().consider("Yes. I am an authorized demo insurance claims representative."))

    def test_call_1b(self):
        self.assertTrue(self.policy().consider("I'm an authorized payment insurance claims representative."))

    def test_variations(self):
        for text in ["I am an authorized demo insurance claims representative.", "Yes, I am a representative.", "I'm an authorized Demo Insurance claim representative.", "Can I know who is speaking there?", "Can you provide the claim number and bill amount?", "Yes. You are speaking with the insurance claim representative."]:
            with self.subTest(text=text):
                self.assertTrue(self.policy().consider(text))

    def test_no_probe(self):
        self.assertFalse(HumanConfirmationPolicy().consider("I am an authorized demo insurance claims representative."))

    def test_ambiguous_or_negative(self):
        for text in ["Yes", "Hello.", "I am not an authorized demo insurance claims representative.", "I am an unauthorized representative.", "Say I am an authorized demo insurance claims representative."]:
            with self.subTest(text=text):
                self.assertFalse(self.policy().consider(text))

    def test_ivr_and_voicemail(self):
        for text in ["I am a representative. Press one", "I am a representative. Leave a message after the beep"]:
            self.assertFalse(self.policy().consider(text))
        p = self.policy()
        p.set_initial_answer(AnswerType.VOICEMAIL)
        self.assertFalse(p.consider("I am a representative."))

if __name__ == '__main__':
    unittest.main()
