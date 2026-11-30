import unittest
from app.services.telemetry import metric_payload, outcome_for, ACTIVE_TTL, TERMINAL_TTL

class TTFBMetricsData:
    processor = 'llm'
    value = .25

class Tests(unittest.TestCase):
    def test_metric(self):
        self.assertEqual(metric_payload(TTFBMetricsData())['seconds'], .25)
    def test_invalid(self):
        item = TTFBMetricsData()
        for value in (-1, float('nan'), float('inf'), None):
            item.value = value
            self.assertIsNone(metric_payload(item))
    def test_unknown(self):
        self.assertIsNone(metric_payload(object()))
    def test_outcome(self):
        self.assertEqual(outcome_for('voicemail.outcome', {'outcome':'message_finished'}, None, 'voicemail'), 'message_finished')
        self.assertEqual(outcome_for('call.completed', {}, 'message_finished', 'completed'), 'message_finished')
    def test_ttl(self):
        self.assertGreater(ACTIVE_TTL, TERMINAL_TTL)
