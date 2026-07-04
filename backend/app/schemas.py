from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel


class MeetingResponse(BaseModel):
    id: str
    title: str
    meeting_date: Optional[datetime]
    status: str
    created_at: datetime
    processed_at: Optional[datetime]

    model_config = {"from_attributes": True}


class MeetingDetail(MeetingResponse):
    content: str


class QueryRequest(BaseModel):
    question: str


class QueryResponse(BaseModel):
    question: str
    answer: str
    sources: List[Any] = []
