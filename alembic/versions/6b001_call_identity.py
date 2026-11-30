"""Call identity foundation."""
from alembic import op
import sqlalchemy as sa
revision = "6b001"
down_revision = "55e9cd470cc5"
branch_labels = None
depends_on = None

def upgrade():
    op.add_column("calls", sa.Column("stream_sid", sa.String(128)))
    op.add_column("call_events", sa.Column("event_id", sa.Uuid()))
    op.create_unique_constraint("uq_call_events_event_id", "call_events", ["event_id"])

def downgrade():
    op.drop_constraint("uq_call_events_event_id", "call_events", type_="unique")
    op.drop_column("call_events", "event_id")
    op.drop_column("calls", "stream_sid")
