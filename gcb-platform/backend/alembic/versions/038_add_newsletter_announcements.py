"""Announcement sends: nullable post, content hash, and a duplicate slot.

Revision ID: 038
Revises: 037
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "038"
down_revision = "037"
branch_labels = None
depends_on = None

_ANNOUNCEMENT_SLOT = sa.text(
    "campaign_type = 'announcement' AND content_hash IS NOT NULL "
    "AND status NOT IN ('failed', 'cancelled', 'not_sent')"
)


def upgrade():
    op.alter_column(
        "newsletter_campaign_sends",
        "post_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )
    op.add_column("newsletter_campaign_sends", sa.Column("content_hash", sa.String(length=64), nullable=True))
    op.add_column("newsletter_campaign_sends", sa.Column("subject", sa.String(length=255), nullable=True))
    op.create_index(
        "ix_newsletter_campaign_sends_content_hash",
        "newsletter_campaign_sends",
        ["content_hash"],
    )
    op.create_index(
        "uq_newsletter_announcement_audience_content",
        "newsletter_campaign_sends",
        ["audience", "content_hash"],
        unique=True,
        postgresql_where=_ANNOUNCEMENT_SLOT,
    )


def downgrade():
    op.execute(
        "DELETE FROM newsletter_campaign_sends "
        "WHERE post_id IS NULL OR campaign_type = 'announcement'"
    )
    op.drop_index(
        "uq_newsletter_announcement_audience_content",
        table_name="newsletter_campaign_sends",
    )
    op.drop_index(
        "ix_newsletter_campaign_sends_content_hash",
        table_name="newsletter_campaign_sends",
    )
    op.drop_column("newsletter_campaign_sends", "subject")
    op.drop_column("newsletter_campaign_sends", "content_hash")
    op.alter_column(
        "newsletter_campaign_sends",
        "post_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )
