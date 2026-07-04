import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import create_tables
from app.routers import meetings, query
from app.services.cognee_service import setup_cognee

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure the data directory exists before cognee tries to write to it.
    os.makedirs(settings.data_path, exist_ok=True)

    await create_tables()
    await setup_cognee(
        llm_api_key=settings.llm_api_key,
        data_path=settings.data_path,
        llm_endpoint=settings.llm_endpoint,
        llm_model=settings.llm_model,
    )

    logger.info("Recall API is ready.")
    yield
    logger.info("Recall API shutting down.")


app = FastAPI(
    title="Recall API",
    description="Meeting Intelligence powered by Cognee",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    # No cookies/auth headers cross-origin — the frontend calls the API with
    # plain fetch(), so allow_credentials stays False. This lets allow_origins
    # safely be "*" (browsers reject "*" combined with allow_credentials=True).
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(meetings.router, prefix="/api/meetings", tags=["meetings"])
app.include_router(query.router, prefix="/api", tags=["query"])


@app.get("/health", tags=["health"])
async def health():
    return {"status": "ok", "service": "recall-api"}
