import logging

from fastapi import APIRouter, HTTPException

from app.schemas import QueryRequest, QueryResponse
from app.services.cognee_service import query_meetings

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/query", response_model=QueryResponse)
async def query(request: QueryRequest):
    """
    Ask a question across all meeting transcripts.

    Uses Cognee's GRAPH_COMPLETION — traverses the knowledge graph
    to synthesize an answer from relationships, not just text similarity.
    """
    if not request.question.strip():
        raise HTTPException(status_code=422, detail="Question cannot be empty.")

    try:
        result = await query_meetings(request.question.strip())
    except Exception as exc:
        logger.exception("Query failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Query failed: {exc}")

    return QueryResponse(
        question=request.question,
        answer=result["answer"],
        sources=result["sources"],
    )
