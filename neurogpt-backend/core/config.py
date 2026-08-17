from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Optional


class Settings(BaseSettings):
    # App
    APP_NAME: str = "NeuroGPT"
    APP_VERSION: str = "2.0.0"
    DEBUG: bool = False
    ENVIRONMENT: str = "development"

    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    ALLOWED_ORIGINS: list[str] = ["http://localhost:3000", "http://localhost:80"]

    # OpenAI
    OPENAI_API_KEY: str
    OPENAI_DEFAULT_MODEL: str = "gpt-4-turbo-preview"
    OPENAI_FAST_MODEL: str = "gpt-3.5-turbo"
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://neurogpt:neurogpt@localhost:5432/neurogpt"
    DATABASE_POOL_SIZE: int = 10

    # Vector DB
    CHROMA_PERSIST_DIR: str = "./vector_store"
    CHROMA_COLLECTION_NAME: str = "neurogpt_memory"

    # Auth / JWT
    SECRET_KEY: str = "change-this-in-production-please-use-random-256-bit-key"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # File uploads
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 50
    ALLOWED_EXTENSIONS: list[str] = [".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg"]

    # Voice
    WHISPER_MODEL: str = "base"  # tiny | base | small | medium | large
    ELEVENLABS_API_KEY: Optional[str] = None

    # Tools
    WEATHER_API_KEY: Optional[str] = None
    SERPAPI_KEY: Optional[str] = None

    # Limits
    MAX_TOKENS: int = 4096
    MAX_CONTEXT_MESSAGES: int = 20
    MAX_MEMORY_RESULTS: int = 5
    MAX_RAG_CHUNKS: int = 6

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True


@lru_cache()
def get_settings() -> Settings:
    return Settings()
