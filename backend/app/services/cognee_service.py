"""
Cognee integration layer.

All cognee calls are isolated here so the rest of the app
never imports cognee directly — makes mocking easy and keeps
the blast radius of any cognee API changes to one file.
"""

import logging
import os
import re

logger = logging.getLogger(__name__)

# All meetings share one dataset so cross-meeting queries work.
DATASET_NAME = "recall_meetings"

# Marks the start of the Evidence block cognee appends when include_references=True.
_EVIDENCE_HEADER = "Evidence:"


def _set_cognee_env(llm_api_key: str, llm_endpoint: str, llm_model: str, data_path: str) -> None:
    """
    Set env vars that cognee reads through pydantic-settings.
    Must run before any cognee module is imported, because LLMConfig
    and EmbeddingConfig are instantiated at import time via @lru_cache.

    Works with any OpenAI-compatible provider (Groq, Together, OpenAI, etc.)
    just by changing the endpoint and model name.
    """
    env = {
        # LLM — "openai" provider uses the OpenAI client, which works with
        # any OpenAI-compatible endpoint (Groq, Together AI, etc.)
        "LLM_PROVIDER": "openai",
        "LLM_MODEL": llm_model,
        "LLM_ENDPOINT": llm_endpoint,
        "LLM_API_KEY": llm_api_key,
        # Embeddings — fastembed runs locally, no API key needed.
        # Downloads the model (~130 MB) on first run.
        "EMBEDDING_PROVIDER": "fastembed",
        "EMBEDDING_MODEL": "BAAI/bge-small-en-v1.5",
        "EMBEDDING_DIMENSIONS": "384",
        # Cognee relational DB (separate from app recall.db)
        "DB_PROVIDER": "sqlite",
        "DB_URL": f"sqlite+aiosqlite:///{data_path}/cognee.db",
        # Vector store (LanceDB — no extra infra needed)
        "VECTOR_DB_PROVIDER": "lancedb",
        "VECTOR_DB_PATH": data_path,
        # Every query here is an independent one-off question, not a multi-turn
        # conversation — disable cognee's session memory so repeated/similar
        # questions always get a real answer instead of a cached "Got it."
        "CACHING": "false",
    }
    for key, value in env.items():
        os.environ.setdefault(key, value)

    # These must always reflect the current runtime values.
    os.environ["LLM_API_KEY"] = llm_api_key
    os.environ["LLM_ENDPOINT"] = llm_endpoint


async def setup_cognee(llm_api_key: str, data_path: str, llm_endpoint: str = "https://api.groq.com/openai/v1", llm_model: str = "groq/llama-3.3-70b-versatile") -> None:
    """Call once at app startup."""
    _set_cognee_env(llm_api_key, llm_endpoint, llm_model, data_path)
    import cognee  # noqa: F401  — lazy import; env vars must be set first
    logger.info("Cognee configured — model=%s  embeddings=fastembed(local)  dataset=%s", llm_model, DATASET_NAME)


async def ingest_meeting(meeting_id: str, title: str, content: str) -> None:
    """
    Add a meeting transcript to the shared dataset and rebuild the graph.

    cognee.add()    — stores the raw text + metadata
    cognee.cognify()— extracts entities/relationships and writes the graph
    """
    import cognee

    # Prefix the title so cognee includes it in entity extraction.
    text = f"Meeting Title: {title}\n\n{content}"

    logger.info("Ingesting meeting %s into cognee ...", meeting_id)
    await cognee.add([text], dataset_name=DATASET_NAME)
    await cognee.cognify()
    logger.info("Meeting %s successfully ingested.", meeting_id)


async def query_meetings(question: str) -> dict:
    """
    Query the knowledge graph using GRAPH_COMPLETION.

    GRAPH_COMPLETION traverses entity relationships to produce
    a synthesized answer — not just a nearest-neighbour chunk.
    This is what makes cross-meeting queries work.
    """
    import cognee
    from cognee.modules.search.types import SearchType

    logger.info("Querying cognee: %r", question)
    raw: list = await cognee.search(
        query_text=question,
        query_type=SearchType.GRAPH_COMPLETION,
        include_references=True,
    ) or []

    answer_parts: list[str] = []
    for item in raw:
        if isinstance(item, dict) and "search_result" in item:
            for sub_item in item["search_result"]:
                text = _extract_text(sub_item)
                if text:
                    answer_parts.append(text)
            continue
        text = _extract_text(item)
        if text:
            answer_parts.append(text)

    combined = "\n\n".join(answer_parts)
    answer, evidence_snippets = _split_evidence(combined)
    sources = await _match_sources(evidence_snippets) if evidence_snippets else []

    if not answer:
        answer = "No relevant information found in the meeting transcripts."

    logger.info("Query returned %d result(s), %d source(s).", len(raw), len(sources))
    return {"answer": answer, "sources": sources}


def _extract_text(item: object) -> str:
    """
    Normalize a cognee search result item to a plain string.

    Cognee's result format varies across versions; handle all known shapes.
    """
    if isinstance(item, str):
        return item.strip()

    if isinstance(item, dict):
        for key in ("text", "content", "answer", "description", "summary"):
            value = item.get(key)
            if value and isinstance(value, str):
                return value.strip()
        return ""

    for attr in ("text", "content", "answer", "description"):
        value = getattr(item, attr, None)
        if value and isinstance(value, str):
            return value.strip()

    return str(item).strip()


def _split_evidence(text: str) -> tuple[str, list[str]]:
    """
    Split cognee's include_references output into (answer, quoted snippets).

    cognee appends "\n\nEvidence:\n- chunk N of document ...: \"<snippet>\""
    bullets to the answer string. We pull the quoted snippets back out so
    they can be matched against our own meeting transcripts.
    """
    if _EVIDENCE_HEADER not in text:
        return text.strip(), []
    answer_part, _, evidence_part = text.partition(_EVIDENCE_HEADER)
    snippets = re.findall(r':\s*"([^"]+)"', evidence_part)
    return answer_part.strip(), snippets


async def _match_sources(snippets: list[str]) -> list[str]:
    """
    Map Evidence snippets back to meeting titles by substring match.

    cognee's Evidence cites its own internal document naming, which isn't
    meaningful to an end user — but each snippet is a verbatim (whitespace-
    collapsed) excerpt of the original transcript, so we can identify which
    meeting it came from by matching against the transcripts we already store.
    """
    from sqlalchemy import select

    from app.database import AsyncSessionLocal
    from app.models import Meeting

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Meeting.title, Meeting.content))
        rows = result.all()

    # Must mirror the exact text ingest_meeting() sends to cognee.add() —
    # the DB stores raw content only, without the "Meeting Title: ..." prefix.
    flattened = [
        (title, " ".join(f"Meeting Title: {title}\n\n{content}".split()))
        for title, content in rows
    ]

    matched: list[str] = []
    for snippet in snippets:
        needle = snippet.rstrip(".…").strip()[:60]
        if not needle:
            continue
        for title, flat_content in flattened:
            if needle in flat_content and title not in matched:
                matched.append(title)
                break
    return matched


async def delete_meeting_data(title: str) -> None:
    """
    Remove a meeting's transcript from cognee's dataset (best-effort).

    Our own cognee.add() call doesn't return a data_id we can persist, so we
    identify the target document by its "Meeting Title: {title}" prefix —
    the same prefix ingest_meeting() writes. Never raises: a missing/already
    -deleted document is not the caller's problem.
    """
    import cognee
    from urllib.parse import urlparse
    from urllib.request import url2pathname
    from cognee.modules.users.methods import get_default_user

    prefix = f"Meeting Title: {title}"
    try:
        user = await get_default_user()
        datasets = await cognee.datasets.list_datasets(user)
        target = next((d for d in datasets if d.name == DATASET_NAME), None)
        if not target:
            return

        items = await cognee.datasets.list_data(target.id, user)
        for item in items:
            location = item.raw_data_location or ""
            # raw_data_location is a file:// URI (e.g. "file:///C:/...").
            # url2pathname correctly strips the extra leading slash Windows
            # drive letters get, and is a no-op on POSIX paths.
            path = url2pathname(urlparse(location).path) if location else ""
            try:
                with open(path, "r", encoding="utf-8", errors="replace") as f:
                    head = f.read(len(prefix))
            except OSError:
                continue
            if head == prefix:
                await cognee.datasets.delete_data(dataset_id=target.id, data_id=item.id, user=user)
                logger.info("Removed meeting '%s' from cognee dataset.", title)
                return

        logger.warning("No cognee document matched meeting '%s' for deletion.", title)
    except Exception:
        logger.exception("Failed to remove meeting '%s' from cognee dataset (non-fatal).", title)
