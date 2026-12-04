"""Conservative queue announcements before human confirmation, after DTMF."""
import re

_QUEUE = re.compile(
    r"\b(?:next available (?:agent|representative)|your call will be answered|"
    r"please continue to hold|all (?:our )?(?:agents|representatives) are (?:currently )?busy|"
    r"estimated wait time)\b", re.I)
_NEGATED = re.compile(r"\b(?:do not|don't|never)\s+(?:please\s+)?(?:hold|continue to hold)\b", re.I)


def is_queue_announcement(text: str) -> bool:
    text = ' '.join(text.split())
    return bool(_QUEUE.search(text) and not _NEGATED.search(text))


def queue_context_allowed(state, timeout_recoverable):
    return state == "waiting_for_next_menu" or (state == "failed" and timeout_recoverable)
