import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from loguru import logger

from core.config import get_settings
from database.models import init_db
from api.auth import router as auth_router
from api.chat import router as chat_router
from api.upload import router as upload_router
from api.extras import memory_router, history_router, search_router
from api.voice import router as voice_router

settings = get_settings()

# Create necessary directories
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.CHROMA_PERSIST_DIR, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    logger.info(f"🧠 NeuroGPT v{settings.APP_VERSION} starting up...")

    # Init database
    try:
        await init_db()
        logger.info("✅ Database initialized")
    except Exception as e:
        logger.warning(f"⚠️  DB init failed (running without DB): {e}")

    # Warm up orchestrator
    try:
        from agents.orchestrator import get_orchestrator
        get_orchestrator()
        logger.info("✅ AI Orchestrator ready")
    except Exception as e:
        logger.warning(f"⚠️  Orchestrator init failed: {e}")

    logger.info(f"🚀 NeuroGPT online at http://{settings.HOST}:{settings.PORT}")
    yield

    logger.info("👋 NeuroGPT shutting down...")


app = FastAPI(
    title="NeuroGPT API",
    description="Neural Intelligence Platform — Memory, RAG, Tools, Voice",
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── Middleware ───────────────────────────────────────────────────────

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)


# ── Routes ───────────────────────────────────────────────────────────

app.include_router(auth_router)
app.include_router(chat_router)
app.include_router(upload_router)
app.include_router(memory_router)
app.include_router(history_router)
app.include_router(voice_router)
app.include_router(search_router)

# ── Health check ─────────────────────────────────────────────────────

@app.get("/health", tags=["system"])
async def health():
    return {
        "status": "online",
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
    }


@app.get("/", tags=["system"])
async def root():
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "health": "/health",
    }
