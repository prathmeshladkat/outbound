import unittest
from unittest.mock import AsyncMock
from types import SimpleNamespace
from uuid import uuid4
from app.database.models import Call, InsuranceClaim, ClaimFollowup
from app.services.claims import ClaimService, ClaimUnavailableError
from app.api.schemas.calls import DialCallRequest

class ClaimTests(unittest.IsolatedAsyncioTestCase):
    def test_nullable_link(self):
        self.assertTrue(Call.__table__.c.claim_id.nullable)
        self.assertTrue(ClaimFollowup.__table__.c.call_id.unique)
        self.assertIsNone(DialCallRequest(phone_number="0000000000").claim_id)

    async def test_destination(self):
        service = ClaimService(None)
        claim = SimpleNamespace(payer_phone_number="0000000000")
        service.repository.get = AsyncMock(return_value=claim)
        self.assertIs(await service.validate_destination(uuid4(), "0000000000"), claim)
        with self.assertRaises(ClaimUnavailableError):
            await service.validate_destination(uuid4(), "1111111111")
        service.repository.get.return_value = None
        with self.assertRaises(ClaimUnavailableError):
            await service.validate_destination(uuid4(), "0000000000")

    async def test_call_scope(self):
        service = ClaimService(None)
        service.repository.for_call = AsyncMock(return_value=None)
        with self.assertRaises(ClaimUnavailableError):
            await service.for_call(uuid4())
        claim = object()
        service.repository.for_call.return_value = claim
        call_id = uuid4()
        self.assertIs(await service.for_call(call_id), claim)
        service.repository.for_call.assert_awaited_with(call_id)
