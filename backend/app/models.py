from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True, index=True)
    display_name = Column(String(100), nullable=False, default="Kavach User")
    mobile = Column(String(20), unique=True, nullable=True, index=True)
    password_hash = Column(String(128), nullable=True)
    kavach_points = Column(Integer, nullable=False, default=0)
    pending_points = Column(Integer, nullable=False, default=0)
    guardian_name = Column(String(100), nullable=False, default="Maa (Family Guardian)")
    guardian_phone = Column(String(32), nullable=False, default="+91 98765 00000")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    reports = relationship("ScamReport", back_populates="user")


class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    category = Column(String(64), nullable=False, default="other")
    status = Column(String(32), nullable=False, default="pending")  # pending | awaiting_moderator | community_confirmed
    public_label = Column(String(64), nullable=False, default="Community Reported Pattern")
    report_count = Column(Integer, nullable=False, default=1)
    moderator_approved = Column(Boolean, nullable=False, default=False)
    is_sample = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    reports = relationship("ScamReport", back_populates="campaign")
    entities = relationship("ReportEntity", back_populates="campaign")


class ScamReport(Base):
    __tablename__ = "scam_reports"
    __table_args__ = (
        UniqueConstraint("user_id", "content_hash", name="uq_user_content_hash"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), nullable=True, index=True)
    content_hash = Column(String(64), nullable=False, index=True)
    masked_summary = Column(Text, nullable=False)
    category = Column(String(64), nullable=False, default="other")
    verdict = Column(String(64), nullable=False, default="Suspicious")
    points_status = Column(String(32), nullable=False, default="pending")  # pending | confirmed
    bonus_awarded = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="reports")
    campaign = relationship("Campaign", back_populates="reports")
    entities = relationship("ReportEntity", back_populates="report")


class ReportEntity(Base):
    __tablename__ = "report_entities"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("scam_reports.id"), nullable=False, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), nullable=False, index=True)
    entity_type = Column(String(32), nullable=False, index=True)  # phone | upi | url | template
    entity_value = Column(String(255), nullable=False, index=True)
    public_label = Column(String(64), nullable=False, default="Community Reported Pattern")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    report = relationship("ScamReport", back_populates="entities")
    campaign = relationship("Campaign", back_populates="entities")


class Appeal(Base):
    __tablename__ = "appeals"

    id = Column(Integer, primary_key=True, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), nullable=True)
    entity_value = Column(String(255), nullable=False)
    requester_name = Column(String(120), nullable=False)
    requester_contact = Column(String(120), nullable=False)
    reason = Column(Text, nullable=False)
    status = Column(String(32), nullable=False, default="under_review")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class EmergencyAlert(Base):
    __tablename__ = "emergency_alerts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), nullable=False, index=True)
    guardian_name = Column(String(100), nullable=False)
    guardian_phone = Column(String(32), nullable=False)
    triage_answers = Column(Text, nullable=False)
    alert_message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"
    __table_args__ = (
        UniqueConstraint("user_id", "quiz_date", name="uq_user_quiz_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), nullable=False, index=True)
    quiz_date = Column(String(16), nullable=False)
    score = Column(Integer, nullable=False)
    points_awarded = Column(Integer, nullable=False, default=5)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class RewardRedemption(Base):
    __tablename__ = "reward_redemptions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    brand = Column(String(64), nullable=False)
    points_spent = Column(Integer, nullable=False)
    voucher_value_inr = Column(Integer, nullable=False)
    mock_code = Column(String(64), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
