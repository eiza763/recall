import logging
from datetime import datetime
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import AsyncSessionLocal, get_db
from app.models import Meeting
from app.schemas import MeetingDetail, MeetingResponse
from app.services.cognee_service import delete_meeting_data, ingest_meeting

logger = logging.getLogger(__name__)
router = APIRouter()


# ─── Background task ─────────────────────────────────────────────────────────

async def _process_meeting(meeting_id: str, title: str, content: str) -> None:
    """
    Runs after the HTTP response is returned.
    Calls cognee, then updates the meeting status in the DB.
    """
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
        meeting = result.scalar_one_or_none()
        if not meeting:
            return

        try:
            await ingest_meeting(meeting_id, title, content)
            meeting.status = "ready"
            meeting.processed_at = datetime.utcnow()
        except Exception as exc:
            logger.exception("Cognee ingestion failed for meeting %s", meeting_id)
            meeting.status = "failed"
            meeting.error_message = str(exc)[:500]

        await db.commit()


# ─── Routes ───────────────────────────────────────────────────────────────────

@router.post("", response_model=MeetingResponse, status_code=201)
async def upload_meeting(
    background_tasks: BackgroundTasks,
    title: str = Form(..., description="Meeting title"),
    content: Optional[str] = Form(default=None, description="Paste transcript here"),
    meeting_date: Optional[str] = Form(default=None, description="ISO date, e.g. 2024-03-15"),
    file: Optional[UploadFile] = File(default=None, description=".txt transcript file"),
    db: AsyncSession = Depends(get_db),
):
    """
    Upload a meeting transcript via text paste or .txt file upload.
    Returns immediately with status='processing'.
    Cognee ingestion runs in the background.
    """
    # Resolve content: file takes precedence over pasted text.
    if file is not None:
        raw = await file.read()
        content = raw.decode("utf-8", errors="replace")

    if not content or not content.strip():
        raise HTTPException(
            status_code=422,
            detail="Transcript is required. Paste text or upload a .txt file.",
        )

    parsed_date: Optional[datetime] = None
    if meeting_date:
        try:
            parsed_date = datetime.fromisoformat(meeting_date)
        except ValueError:
            pass  # Non-fatal — date is optional

    meeting = Meeting(
        id=str(uuid4()),
        title=title.strip(),
        content=content.strip(),
        meeting_date=parsed_date,
        status="processing",
        created_at=datetime.utcnow(),
    )
    db.add(meeting)
    await db.commit()
    await db.refresh(meeting)

    background_tasks.add_task(
        _process_meeting,
        meeting.id,
        meeting.title,
        meeting.content,
    )

    logger.info("Meeting '%s' created (id=%s) — ingestion queued.", meeting.title, meeting.id)
    return meeting


@router.get("", response_model=list[MeetingResponse])
async def list_meetings(db: AsyncSession = Depends(get_db)):
    """Return all meetings, newest first."""
    result = await db.execute(select(Meeting).order_by(Meeting.created_at.desc()))
    return result.scalars().all()


@router.get("/{meeting_id}", response_model=MeetingDetail)
async def get_meeting(meeting_id: str, db: AsyncSession = Depends(get_db)):
    """Return a single meeting including its full transcript."""
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")
    return meeting


@router.delete("/{meeting_id}", status_code=204)
async def delete_meeting(meeting_id: str, db: AsyncSession = Depends(get_db)):
    """Remove a meeting record and its transcript from cognee's dataset."""
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")
    await delete_meeting_data(meeting.title)
    await db.delete(meeting)
    await db.commit()
