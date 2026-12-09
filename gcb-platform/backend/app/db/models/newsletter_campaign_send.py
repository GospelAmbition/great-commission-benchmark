"""Newsletter campaign send audit model."""
from sqlalchemy import Column, String, DateTime, ForeignKey, Integer, Index, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import backref, relationship
from sqlalchemy.sql import func
import uuid

from app.db.base import Base

# One live announcement slot per audience and content hash. Failed, cancelled,
# and not_sent rows stay in the table for the audit log and do not block a retry.
_ANNOUNCEMENT_SLOT = (
    "campaign_type = 'announcement' AND content_hash IS NOT NULL "
    "AND status NOT IN ('failed', 'cancelled', 'not_sent')"
)


class NewsletterCampaignSend(Base):
    """Stores newsletter send attempts for duplicate-send protection and audits."""

    __tablename__ = "newsletter_campaign_sends"
    __table_args__ = (
        Index(
            "uq_newsletter_announcement_audience_content",
            "audience",
            "content_hash",
            unique=True,
            sqlite_where=text(_ANNOUNCEMENT_SLOT),
            postgresql_where=text(_ANNOUNCEMENT_SLOT),
        ),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    post_id = Column(UUID(as_uuid=True), ForeignKey("blog_posts.id", ondelete="CASCADE"), nullable=True, index=True)
    audience = Column(String(20), nullable=False, index=True)  # test | production
    campaign_type = Column(String(20), nullable=False, default="newsletter", index=True)  # newsletter | highlight | announcement
    content_hash = Column(String(64), nullable=True, index=True)
    subject = Column(String(255), nullable=True)
    campaign_id = Column(String(255), nullable=True)
    recipient_count = Column(Integer, nullable=True)
    status = Column(String(20), nullable=False, default="sent", index=True)
    provider = Column(String(50), nullable=False, default="mailerlite")
    error_message = Column(String(255), nullable=True)
    target_group_id = Column(String(255), nullable=True)
    last_checked_at = Column(DateTime(timezone=True), nullable=True)
    sent_by_user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    post = relationship(
        "BlogPost",
        backref=backref("newsletter_campaign_sends", passive_deletes=True),
    )
    sent_by_user = relationship("User", backref="newsletter_campaign_sends")
