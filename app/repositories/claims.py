from sqlalchemy import select
from app.database.models import Call, InsuranceClaim


class ClaimRepository:
    def __init__(self, db):
        self.db = db

    async def get(self, claim_id):
        return await self.db.get(InsuranceClaim, claim_id)

    async def for_call(self, call_id):
        result = await self.db.execute(
            select(InsuranceClaim).join(Call, Call.claim_id == InsuranceClaim.id)
            .where(Call.id == call_id, Call.direction == "outbound")
        )
        return result.scalar_one_or_none()
