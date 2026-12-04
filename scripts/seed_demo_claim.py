"""Local fictional data only. Does not dial a phone."""
import asyncio
import os
from datetime import date
from decimal import Decimal
from uuid import UUID
from dotenv import load_dotenv
load_dotenv()
from app.database.session import AsyncSessionLocal, engine
from app.database.models import InsuranceClaim

DEMO_ID = UUID("70000000-0000-4000-8000-000000000001")

async def main():
    phone = os.environ.get("EXOTEL_TEST_TO", "")
    if not 10 <= len(phone) <= 20:
        raise ValueError("Set EXOTEL_TEST_TO to your authorized test number")
    try:
        async with AsyncSessionLocal() as db, db.begin():
            existing = await db.get(InsuranceClaim, DEMO_ID)
            if existing is None:
                db.add(InsuranceClaim(id=DEMO_ID, claim_number="DEMO-CL-001",
                    payer_name="Demo Insurance", payer_phone_number=phone,
                    patient_name="Fictional Demo Patient", member_id="DEMO-MEMBER-001",
                    provider_name="Demo Hospital", provider_npi=None, provider_tax_id=None,
                    date_of_service=date(2026, 10, 1), billed_amount=Decimal("1250.00"), status="submitted"))
            elif existing.payer_phone_number != phone:
                raise ValueError("Existing demo destination differs; review manually")
        print("Demo claim ID:", DEMO_ID)
    finally:
        await engine.dispose()

if __name__ == "__main__":
    asyncio.run(main())
