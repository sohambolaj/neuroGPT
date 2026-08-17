"""
memory.py — Memory management endpoints
history.py — Conversation history endpoints
voice.py   — Voice transcription endpoint
search.py  — Semantic search endpoint
All in one file for brevity.
"""

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from pydantic import BaseModel
from typing import Optional
import tempfile, os

from database.models import Conversation, Message, Memory, get_db, User
from core.auth import get_current_user
from memory.engine import get_memory_engine
from rag.pipeline import get_rag_pipeline
from core.config import get_settings

settings = get_settings()

# ── Memory ───────────────────────────────────────────────────────────

memory_router = APIRouter(prefix="/memory", tags=["memory"])


class MemoryCreate(BaseModel):
    content: str
    memory_type: str = "fact"


@memory_router.get("")
async def list_memories(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    engine = get_memory_engine()
    memories = await engine.list_memories(current_user.id, db)
    return [
        {
            "id": m.id,
            "content": m.content,
            "type": m.memory_type,
            "importance": m.importance,
            "created_at": m.created_at,
        }
        for m in memories
    ]


@memory_router.post("")
async def create_memory(
    req: MemoryCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    engine = get_memory_engine()
    memory_id = await engine.store(current_user.id, req.content, req.memory_type, db)
    return {"id": memory_id, "content": req.content, "type": req.memory_type}


@memory_router.delete("/{memory_id}")
async def delete_memory(
    memory_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    engine = get_memory_engine()
    await engine.delete_memory(memory_id, current_user.id, db)
    return {"message": "Memory deleted"}


@memory_router.delete("")
async def clear_all_memories(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await db.execute(delete(Memory).where(Memory.user_id == current_user.id))
    await db.commit()
    return {"message": "All memories cleared"}


# ── History ──────────────────────────────────────────────────────────

history_router = APIRouter(prefix="/history", tags=["history"])


@history_router.get("")
async def list_conversations(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Conversation)
        .where(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
    )
    convs = result.scalars().all()
    return [
        {
            "id": c.id,
            "title": c.title,
            "personality": c.personality,
            "pinned": c.pinned,
            "created_at": c.created_at,
            "updated_at": c.updated_at,
        }
        for c in convs
    ]


@history_router.get("/{conversation_id}")
async def get_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    msgs_result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at)
    )
    messages = msgs_result.scalars().all()

    return {
        "id": conv.id,
        "title": conv.title,
        "personality": conv.personality,
        "pinned": conv.pinned,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "model": m.model,
                "tools_used": m.tools_used,
                "created_at": m.created_at,
            }
            for m in messages
        ],
    }


@history_router.delete("/{conversation_id}")
async def delete_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Not found")
    await db.delete(conv)
    await db.commit()
    return {"message": "Conversation deleted"}


@history_router.patch("/{conversation_id}")
async def update_conversation(
    conversation_id: str,
    title: Optional[str] = None,
    pinned: Optional[bool] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Not found")
    if title is not None:
        conv.title = title
    if pinned is not None:
        conv.pinned = pinned
    await db.commit()
    return {"message": "Updated"}


# ── Voice ────────────────────────────────────────────────────────────

voice_router = APIRouter(prefix="/voice", tags=["voice"])


@voice_router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Transcribe audio using OpenAI Whisper API."""
    from openai import AsyncOpenAI
    client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

    with tempfile.NamedTemporaryFile(suffix=".webm", delete=False) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name

    try:
        with open(tmp_path, "rb") as audio_file:
            transcript = await client.audio.transcriptions.create(
                model="whisper-1",
                file=audio_file,
                response_format="text",
            )
        return {"transcript": transcript, "success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")
    finally:
        os.unlink(tmp_path)


# ── Search ───────────────────────────────────────────────────────────

search_router = APIRouter(prefix="/search", tags=["search"])


class SearchRequest(BaseModel):
    query: str
    search_type: str = "all"  # all | documents | memory
    top_k: int = 5


@search_router.post("")
async def semantic_search(
    req: SearchRequest,
    current_user: User = Depends(get_current_user),
):
    results = {"query": req.query, "documents": [], "memories": []}

    if req.search_type in ("all", "documents"):
        rag = get_rag_pipeline()
        chunks = await rag.retrieve(current_user.id, req.query, top_k=req.top_k)
        results["documents"] = chunks

    if req.search_type in ("all", "memory"):
        engine = get_memory_engine()
        memories = await engine.retrieve(current_user.id, req.query, top_k=req.top_k)
        results["memories"] = memories

    return results
