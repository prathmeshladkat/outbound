from app.repositories.claims import ClaimRepository


class ClaimUnavailableError(ValueError):
    pass


class ClaimService:
    """Internal retrieval only. Not an LLM tool or authorization boundary."""
    def __init__(self, db):
        self.repository = ClaimRepository(db)

    async def validate_destination(self, claim_id, phone_number):
        claim = await self.repository.get(claim_id)
        if claim is None or claim.payer_phone_number != phone_number:
            raise ClaimUnavailableError("Claim or destination unavailable")
        return claim

    async def for_call(self, call_id):
        claim = await self.repository.for_call(call_id)
        if claim is None:
            raise ClaimUnavailableError("No claim associated with outbound call")
        return claim
