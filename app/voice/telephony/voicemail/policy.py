"""Conservative, provider-independent voicemail policy."""
import re
import time
from enum import Enum
from collections import deque


class State(str, Enum):
    LISTENING = 'listening'
    CONFIRMED = 'confirmed'
    READY = 'ready'
    MESSAGE_PENDING = 'message_pending'
    FINISHED = 'finished'


class Policy(str, Enum):
    SKIP = 'skip'
    LEAVE_MESSAGE = 'leave_message'


class VoicemailDetector:
    def detect(self, text):
        text = ' '.join(text.lower().replace('’', "'").split())
        if re.search(r'\b(?:press|select|dial)\s+(?:\d|zero|one|two|three|four|five|six|seven|eight|nine|star|pound)\b|\bmain menu\b', text):
            return False
        if re.search(r"\b(?:don't|do not|cannot|can't)\s+(?:leave|record)\b|\b(?:would you like|do you want|can i|could i)\b", text):
            return False
        return bool(re.search(r"\b(?:you(?:'ve| have) reached (?:(?:the|my|our) )?voice[ -]?mail|mailbox is (?:full|not available)|(?:leave (?:a|your) message|record your message|leave your name\b[\s\S]{0,100}?\b(?:a|your) message)\s+(?:after|following) the (?:tone|beep)|(?:unable to (?:take|answer) your call|not available to take your call).{0,100}\b(?:leave|record)\b)", text))


class VoicemailMachine:
    def __init__(self, policy=Policy.SKIP, *, timeout=20, clock=time.monotonic):
        if timeout <= 0:
            raise ValueError('timeout must be positive')
        self.policy = Policy(policy)
        self.timeout = timeout
        self.clock = clock
        self.state = State.LISTENING
        self.fragments = deque(maxlen=6)
        self.detector = VoicemailDetector()
        self.deadline = None

    def reset_menu(self):
        if self.state == State.LISTENING:
            self.fragments.clear()

    def observe(self, text, *, human_confirmed=False, ivr_active=False):
        if self.state != State.LISTENING:
            return None
        if human_confirmed or ivr_active:
            self.fragments.clear()
            return None
        if not text.strip():
            return None
        self.fragments.append(text.strip())
        if not self.detector.detect(' '.join(self.fragments)):
            return None
        unavailable = bool(re.search(r"\bmailbox is (?:full|not available)\b", " ".join(self.fragments).lower()))
        self.fragments.clear()
        if unavailable:
            self.state = State.FINISHED
            return "mailbox_unavailable"
        self.state = State.CONFIRMED
        self.deadline = self.clock() + self.timeout
        if self.policy == Policy.SKIP:
            self.state = State.FINISHED
            return 'skip_voicemail'
        return 'voicemail_detected'

    def tick(self):
        if self.state in (State.CONFIRMED, State.READY, State.MESSAGE_PENDING) and self.clock() >= self.deadline:
            self.state = State.FINISHED
            return 'voicemail_timeout'
        return None

    def beep(self):
        if self.tick():
            return 'voicemail_timeout'
        if self.state == State.CONFIRMED:
            self.state = State.READY
            return 'recording_ready'
        return None

    def begin_message(self):
        if self.tick():
            return 'voicemail_timeout'
        if self.state == State.READY:
            self.state = State.MESSAGE_PENDING
            self.deadline = self.clock() + self.timeout
            return 'play_message'
        return None

    def playback_finished(self):
        if self.state == State.MESSAGE_PENDING:
            self.state = State.FINISHED
            return 'message_finished'
        return None
