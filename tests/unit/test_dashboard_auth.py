import unittest
from unittest.mock import patch
from fastapi import Response, HTTPException
from app.api.routes.dashboard import require_dashboard, settings

class DashboardAuthTests(unittest.TestCase):
    def test_disabled(self):
        with patch.object(settings, 'dashboard_access_token', ''):
            with self.assertRaises(HTTPException) as ctx:
                require_dashboard(Response(), '')
            self.assertEqual(ctx.exception.status_code, 503)

    def test_invalid(self):
        with patch.object(settings, 'dashboard_access_token', 'test-secret'):
            for token in ('', 'Bearer wrong'):
                with self.assertRaises(HTTPException) as ctx:
                    require_dashboard(Response(), token)
                self.assertEqual(ctx.exception.status_code, 401)

    def test_valid(self):
        with patch.object(settings, 'dashboard_access_token', 'test-secret'):
            response = Response()
            require_dashboard(response, 'Bearer test-secret')
            self.assertEqual(response.headers['Cache-Control'], 'no-store')
