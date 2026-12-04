import uuid
from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import Date, DateTime, ForeignKey, Numeric, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column
from app.database.base import Base


class InsuranceClaim(Base):
    __tablename__ = "insurance_claims"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    claim_number: Mapped[str] = mapped_column(String(80), unique=True)
    payer_name: Mapped[str] = mapped_column(String(120))
    payer_phone_number: Mapped[str] = mapped_column(String(20))
    patient_name: Mapped[str] = mapped_column(String(120))
    member_id: Mapped[str] = mapped_column(String(80))
    provider_name: Mapped[str] = mapped_column(String(120))
    provider_npi: Mapped[str | None] = mapped_column(String(20))
    provider_tax_id: Mapped[str | None] = mapped_column(String(30))
    date_of_service: Mapped[date] = mapped_column(Date)
    billed_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(String(40), default="submitted")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ClaimFollowup(Base):
    __tablename__ = "claim_followups"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    call_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("calls.id", ondelete="RESTRICT"), unique=True)
    claim_status: Mapped[str] = mapped_column(String(40))
    representative_name: Mapped[str | None] = mapped_column(String(120))
    reference_number: Mapped[str | None] = mapped_column(String(100))
    processing_timeline: Mapped[str | None] = mapped_column(String(200))
    denial_reason: Mapped[str | None] = mapped_column(Text)
    next_action: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
