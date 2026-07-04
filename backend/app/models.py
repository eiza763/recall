from datetime import datetime

from sqlalchemy import Column, DateTime, String, Text

from app.database import Base


class Meeting(Base):
    __tablename__ = "meetings"

    id = Column(String(36), primary_key=True)
    title = Column(String(255), nullable=False)
    meeting_date = Column(DateTime, nullable=True)
    content = Column(Text, nullable=False)

    # "pending" | "processing" | "ready" | "failed"
    status = Column(String(20), nullable=False, default="pending")
    error_message = Column(Text, nullable=True)

    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    processed_at = Column(DateTime, nullable=True)
