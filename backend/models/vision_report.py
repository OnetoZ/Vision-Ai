import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, ForeignKey
from database import Base


class VisionReport(Base):
    __tablename__ = "vision_reports"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    url = Column(String, nullable=False)
    domain = Column(String, nullable=False, index=True)
    device = Column(String, default="Mobile")
    title = Column(String, nullable=True)
    meta_description = Column(Text, nullable=True)
    status_code = Column(Integer, nullable=True)
    ttfb_ms = Column(Integer, nullable=True)
    is_live_audit = Column(Boolean, default=True)
    performance_score = Column(Integer, nullable=False)
    accessibility_score = Column(Integer, nullable=False)
    best_practices_score = Column(Integer, nullable=False)
    seo_score = Column(Integer, nullable=False)
    agentic_browsing_score = Column(Integer, nullable=False)
    report_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
