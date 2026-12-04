import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Text, ForeignKey
from database import Base


class AIInsight(Base):
    __tablename__ = "ai_insights"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    competitor_id = Column(String, ForeignKey("competitors.id", ondelete="CASCADE"), nullable=True)
    report_id = Column(String, ForeignKey("vision_reports.id", ondelete="SET NULL"), nullable=True)
    target_url = Column(String, nullable=True)
    category = Column(String, nullable=True, default="SEO")  # Performance / SEO / Accessibility / Best Practices / Agentic AI / Growth
    insight_type = Column(String, nullable=False)  # opportunity/threat/trend/recommendation
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    what_to_do = Column(Text, nullable=True)
    how_to_do = Column(Text, nullable=True)  # JSON array of step-by-step instructions
    ai_prompt = Column(Text, nullable=True)  # Copy-ready developer AI prompt
    seo_keywords = Column(Text, nullable=True)  # JSON object {primary, long_tail, questions, ai_queries}
    expected_impact = Column(String, nullable=True)
    action_items = Column(Text, nullable=True)  # JSON array
    priority = Column(String, default="medium")  # high/medium/low
    is_read = Column(Boolean, default=False)
    is_actioned = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
