import unittest
import json
from app.api.websocket.dashboard import notification

class DashboardNotificationTests(unittest.TestCase):
    def test_allowlist(self):
        event = notification(json.dumps({'call_id': '70000000-0000-4000-8000-000000000001', 'event_type': 'transcript.final', 'text': 'private'}))
        self.assertEqual(event['type'], 'call_event')
        self.assertNotIn('text', event)

    def test_invalid(self):
        for raw in ('bad', 'null', '{}', '{"call_id":"bad"}'):
            self.assertIsNone(notification(raw))
