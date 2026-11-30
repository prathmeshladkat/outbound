from sqlalchemy import select
from app.database.models.call import Call
from app.database.session import AsyncSessionLocal

async def bind_identity(call_id, *, provider_sid=None, stream_sid=None):
    async with AsyncSessionLocal() as db:
        async with db.begin():
            call = (await db.execute(select(Call).where(Call.id == call_id).with_for_update())).scalar_one()
            if call.direction != "outbound":
                raise ValueError("Not an outbound call")
            for attr, value in (("provider_call_id", provider_sid), ("stream_sid", stream_sid)):
                if value:
                    if getattr(call, attr) not in (None, value):
                        raise ValueError("Conflicting call identity")
                    setattr(call, attr, value)
