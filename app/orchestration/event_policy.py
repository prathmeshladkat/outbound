from app.orchestration.states import CallState as S, TERMINAL_STATES
from app.orchestration.state_machine import validate_transition, InvalidTransitionError

TARGETS = {'call.connected': S.ANSWERED, 'ivr.detected': S.IVR_DETECTED,
           'dtmf.queued': S.IVR_NAVIGATION, 'human.detected': S.HUMAN_CONNECTED,
           'hold.started': S.HOLD, 'hold.ended': S.HUMAN_CONNECTED,
           'voicemail.detected': S.VOICEMAIL, 'call.completed': S.COMPLETED,
           'call.failed': S.FAILED, 'call.disconnected': S.DISCONNECTED}

def event_target(current, kind):
    target = TARGETS.get(kind, current)
    if current in TERMINAL_STATES or target == current:
        return current
    if kind == 'hold.ended' and current != S.HOLD:
        return current
    if kind == 'hold.started' and current not in (S.HUMAN_CONNECTED, S.IVR_NAVIGATION):
        return current
    try:
        validate_transition(current, target)
    except InvalidTransitionError:
        return current
    return target
