"""Insurance claim foundation."""
from alembic import op
import sqlalchemy as sa
revision = "7a001"
down_revision = "6b001"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("insurance_claims",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("claim_number", sa.String(80), nullable=False, unique=True),
        sa.Column("payer_name", sa.String(120), nullable=False),
        sa.Column("payer_phone_number", sa.String(20), nullable=False),
        sa.Column("patient_name", sa.String(120), nullable=False),
        sa.Column("member_id", sa.String(80), nullable=False),
        sa.Column("provider_name", sa.String(120), nullable=False),
        sa.Column("provider_npi", sa.String(20)),
        sa.Column("provider_tax_id", sa.String(30)),
        sa.Column("date_of_service", sa.Date(), nullable=False),
        sa.Column("billed_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("status", sa.String(40), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    op.add_column("calls", sa.Column("claim_id", sa.Uuid(), nullable=True))
    op.create_foreign_key("fk_calls_claim_id", "calls", "insurance_claims", ["claim_id"], ["id"], ondelete="RESTRICT")
    op.create_index("ix_calls_claim_id", "calls", ["claim_id"])
    op.create_table("claim_followups",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("call_id", sa.Uuid(), sa.ForeignKey("calls.id", ondelete="RESTRICT"), nullable=False, unique=True),
        sa.Column("claim_status", sa.String(40), nullable=False),
        sa.Column("representative_name", sa.String(120)),
        sa.Column("reference_number", sa.String(100)),
        sa.Column("processing_timeline", sa.String(200)),
        sa.Column("denial_reason", sa.Text()),
        sa.Column("next_action", sa.Text()),
        sa.Column("notes", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))


def downgrade():
    op.drop_table("claim_followups")
    op.drop_index("ix_calls_claim_id", table_name="calls")
    op.drop_constraint("fk_calls_claim_id", "calls", type_="foreignkey")
    op.drop_column("calls", "claim_id")
    op.drop_table("insurance_claims")
