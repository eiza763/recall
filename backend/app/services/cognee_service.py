"""
Cognee integration layer.

All cognee calls are isolated here so the rest of the app
never imports cognee directly — makes mocking easy and keeps
the blast radius of any cognee API changes to one file.
"""

import logging
import os

logger = logging.getLogger(__name__)

# All meetings share one dataset so cross-meeting queries work.
DATASET_NAME = "recall_meetings"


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

    answer = (
        "\n\n".join(answer_parts)
        if answer_parts
        else "No relevant information found in the meeting transcripts."
    )

    logger.info("Query returned %d result(s).", len(raw))
    return {"answer": answer, "result_count": len(raw)}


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
