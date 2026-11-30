import unittest
import httpx
from app.telephony.exotel.client import parse_provider_sid
from app.services.telemetry import metric_payload

class TTFBMetricsData:
    value = 0.0

class FinalTests(unittest.TestCase):
    def test_json(self):
        self.assertEqual(parse_provider_sid(httpx.Response(200, json={"Call":{"Sid":"abc"}})), "abc")
    def test_xml(self):
        self.assertEqual(parse_provider_sid(httpx.Response(200, content=b"<TwilioResponse><Call><Sid>abc</Sid></Call></TwilioResponse>")), "abc")
    def test_unknown(self):
        for content in (b"", b"<html>OK</html>", b"<Response><Call/></Response>"):
            with self.assertRaises(ValueError):
                parse_provider_sid(httpx.Response(200, content=content))
    def test_zero(self):
        self.assertIsNone(metric_payload(TTFBMetricsData()))
