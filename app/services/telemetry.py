import math

ACTIVE_TTL = 86400
TERMINAL_TTL = 900
CHANNEL = 'calls.events'

def metric_payload(item):
    # Pipecat TTFB and processing metrics are seconds, not milliseconds.
    kind = type(item).__name__
    if kind not in ('TTFBMetricsData', 'ProcessingMetricsData'):
        return None
    value = getattr(item, 'value', None)
    if not isinstance(value, (int, float)) or not math.isfinite(value) or value <= 0:
        return None
    return {'kind': kind, 'processor': str(getattr(item, 'processor', 'unknown')), 'seconds': float(value)}

def outcome_for(kind, payload, previous, status):
    if kind == 'voicemail.outcome':
        return str(payload.get('outcome') or previous or status)[:100]
    if kind in ('call.completed', 'call.failed', 'call.disconnected'):
        return previous or str(payload.get('reason') or status)[:100]
    return previous
