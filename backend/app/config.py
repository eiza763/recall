from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # LLM API key — Groq key (gsk_...) or OpenAI key (sk-...)
    llm_api_key: str

    # Groq endpoint (cognee reads LLM_ENDPOINT directly from env,
    # but we store it here too so we can pass it to setup_cognee)
    llm_endpoint: str = "https://api.groq.com/openai/v1"
    llm_model: str = "groq/llama-3.3-70b-versatile"

    # App SQLite (meetings metadata)
    database_url: str = "sqlite+aiosqlite:///./data/recall.db"

    # Where cognee stores its graph/vector data
    data_path: str = "./data"

    # Frontend origins allowed by CORS
    cors_origins: List[str] = ["http://localhost:3000", "http://localhost:3001"]

    model_config = SettingsConfigDict(env_file=".env", extra="allow")


settings = Settings()
