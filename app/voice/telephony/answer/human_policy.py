"""Conservative evidence policy; no voice output is triggered by this module."""
import re
from app.voice.telephony.answer.classifier import AnswerClassifier
from app.voice.telephony.answer.human_detector import HumanDetector
from app.voice.telephony.answer.models import AnswerType

class HumanConfirmationPolicy:
    def __init__(self):
        self.classifier = AnswerClassifier()
        self.detector = HumanDetector()
        self.human_turns = 0
        self.strong_turns = 0
        self.confirmed = False
        self.initial_answer = AnswerType.UNKNOWN
        self.probe_sent = False

    def set_initial_answer(self, answer_type: AnswerType):
        self.initial_answer = answer_type

    def mark_probe_sent(self):
        self.probe_sent = True

    @staticmethod
    def is_short_greeting(text: str) -> bool:
        normalized = re.sub(r"[^a-z ]", "", text.lower()).strip()
        return normalized in {"hello", "hi", "hey", "hello there", "good morning", "good afternoon"}

    def should_probe(self, text: str) -> bool:
        """Permit one introduction, without adding human-confirmation evidence."""
        from app.voice.telephony.hold.pre_human import is_queue_announcement
        from app.voice.telephony.voicemail.policy import VoicemailDetector

        if self.confirmed or self.probe_sent or self.initial_answer == AnswerType.VOICEMAIL:
            return False
        if (self.classifier.classify(text).answer_type != AnswerType.UNKNOWN
                or is_queue_announcement(text) or VoicemailDetector().detect(text)):
            return False
        if re.search(r"\b(?:please (?:hold|stay on the line|wait|leave your name)|"
                     r"(?:press|select|dial)\s+(?:\d|zero|one|two|three|four|five|six|seven|eight|nine|star|pound)|"
                     r"(?:currently |temporarily )?unavailable)\b", text, re.I):
            return False
        return (self.detector.detect(text).is_candidate or self.is_short_greeting(text)
                or bool(re.search(r"\b(?:this is|is|i am|i'm) [a-z]+ speaking\b", text, re.I)))

    @staticmethod
    def is_probe_response(text: str) -> bool:
        normalized = " ".join(text.lower().split())
        # Accept explicit first-person representative replies only after a probe.
        # Full matching avoids treating quoted or negated statements as replies.
        reply = re.sub(r"[.!?]+$", "", normalized.replace("’", "'")).strip()
        if re.fullmatch(
            r"(?:(?:yes|yeah|yep|correct|right)[,.! ]+)?"
            r"i(?:'m| am) (?:a|an|the) (?:authorized )?"
            r"(?:(?:demo |payment )?insurance )?(?:claims? )?representative",
            reply,
        ):
            return True
        if re.fullmatch(
            r"(?:can|could|may) i (?:know|ask) who (?:is speaking(?: there)?|is calling)"
            r"|(?:can|could) you (?:please )?(?:provide|repeat|confirm) (?:the )?claim number"
            r"(?: and (?:the )?bill(?:ed)? amount)?",
            reply,
        ):
            return True
        # Replies to the explicit question "Am I speaking with a representative?"
        # Require more than an isolated yes/no to avoid false positives.
        return bool(re.search(
            r"\b(?:yes|yeah|yep|sure|correct|right)[,.! ]+(?:i(?:'m| am)\s+speaking|this is|speaking|how can i help)\b"
            r"|\b(?:i(?:'m| am)\s+speaking|this is\s+[a-z]+\s+speaking|you are speaking with)\b"
            r"|\b(?:how (?:can|may) i (?:help|assist) you)\b"
            r"|\b(?:what is this|what(?:'s| is) this about|who is this|why are you calling)\b",
            normalized,
        ))

    def consider(self, text: str) -> bool:
        if self.confirmed or self.initial_answer == AnswerType.VOICEMAIL:
            return False
        # Exclude prompts even if they include conversational-sounding phrases.
        if self.classifier.classify(text).answer_type != AnswerType.UNKNOWN:
            return False
        evidence = self.detector.detect(text)
        probe_reply = self.probe_sent and self.is_probe_response(text)
        if not evidence.is_candidate and not probe_reply:
            return False
        self.human_turns += 1
        if evidence.score >= 0.8 or probe_reply:
            self.strong_turns += 1
        # Conservative heuristic, NOT proof of a live human.
        if (self.human_turns >= 2 and self.strong_turns >= 1) or (self.probe_sent and self.strong_turns >= 1):
            self.confirmed = True
            return True
        return False
