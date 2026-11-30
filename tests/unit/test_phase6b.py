import unittest
from unittest.mock import patch, AsyncMock, Mock
from uuid import uuid4
from urllib.parse import urlsplit, parse_qs
from app.telephony.exotel.client import correlated_url, ExotelClient

class IdentityTests(unittest.IsolatedAsyncioTestCase):
    def test_url(self):
        cid=uuid4()
        url=correlated_url('wss://example.com/ws/exotel-outbound/token?x=1&call_id=old',cid)
        self.assertEqual(
            parse_qs(urlsplit(url).query),
            {'x': ['1']}
        )

        self.assertEqual(
            urlsplit(url).path.rsplit('/', 1)[-1],
            str(cid)
        )
    def test_invalid_urls(self):
        for url in ('http://example.com/ws/exotel-outbound/token','wss://example.com/ws/exotel-live/token'):
            with self.assertRaises(ValueError): correlated_url(url,uuid4())
    async def test_dial(self):
        c=ExotelClient.__new__(ExotelClient)
        c.config={'EXOTEL_API_HOST':'example.com','EXOTEL_ACCOUNT_SID':'account','EXOTEL_API_KEY':'key','EXOTEL_API_TOKEN':'token','EXOTEL_CALLER_ID':'caller','EXOTEL_STREAM_URL':'wss://example.com/ws/exotel-outbound/token'}
        cid=uuid4()
        with patch('httpx.AsyncClient') as factory:
            client=factory.return_value.__aenter__.return_value
            client.post=AsyncMock(return_value=Mock())
            response=client.post.return_value
            response.json.return_value={'Call':{'Sid':'sid'}}
            self.assertEqual(await c.dial('1234567890',cid),'sid')
            data=client.post.call_args.kwargs['data']
            self.assertEqual(data['Record'],'false')
            self.assertEqual(
                urlsplit(data['StreamUrl']).path.rsplit('/', 1)[-1],
                str(cid)
            )
            
            self.assertNotIn(
                'call_id',
                parse_qs(urlsplit(data['StreamUrl']).query)
            )
            response.raise_for_status.assert_called_once()
