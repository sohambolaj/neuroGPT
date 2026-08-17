from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional
import uuid
import json

from database.models import Conversation, Message, get_db
from core.auth import get_current_user
from core.config import get_settings
from agents.orchestrator import get_orchestrator
from database.models import User

settings = get_settings()
router = APIRouter(prefix="/chat", tags=["chat"])


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str
    history: list[ChatMessage] = []
    personality: str = "jarvis"
    model: Optional[str] = None
    memory_enabled: bool = True
    rag_enabled: bool = True
    use_tools: bool = True


async def _get_or_create_conversation(
    conversation_id: str | None,
    user_id: str,
    db: AsyncSession,
) -> Conversation:
    if conversation_id:
        result = await db.execute(
            select(Conversation).where(
                Conversation.id == conversation_id,
                Conversation.user_id == user_id,
            )
        )
        conv = result.scalar_one_or_none()
        if conv:
            return conv

    # Create new conversation
    conv = Conversation(
        id=str(uuid.uuid4()),
        user_id=user_id,
        title="New Conversation",
    )
    db.add(conv)
    await db.flush()
    return conv


def _build_title(message: str) -> str:
    """Generate a short title from first user message."""
    words = message.strip().split()
    title = " ".join(words[:6])
    return title[:60] + ("..." if len(words) > 6 else "")


@router.post("")
async def chat(
    req: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    orchestrator = get_orchestrator()

    # Get or create conversation
    conv = await _get_or_create_conversation(req.conversation_id, current_user.id, db)

    # Update title if first message
    existing_msgs = await db.execute(
        select(Message).where(Message.conversation_id == conv.id).limit(1)
    )
    if not existing_msgs.scalar_one_or_none():
        conv.title = _build_title(req.message)

    # Save user message to DB
    user_msg = Message(
        id=str(uuid.uuid4()),
        conversation_id=conv.id,
        role="user",
        content=req.message,
    )
    db.add(user_msg)
    await db.commit()

    # Prepare history format for orchestrator
    history = [{"role": m.role, "content": m.content} for m in req.history]

    async def event_generator():
        full_response = ""
        try:
            async for token in orchestrator.stream_response(
                user_id=current_user.id,
                user_message=req.message,
                history=history,
                personality=req.personality,
                model=req.model,
                memory_enabled=req.memory_enabled,
                rag_enabled=req.rag_enabled,
                use_tools=req.use_tools,
            ):
                full_response += token
                # SSE format
                data = json.dumps({"delta": token})
                yield f"data: {data}\n\n"

        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
        finally:
            yield "data: [DONE]\n\n"

            # Save assistant response to DB
            if full_response:
                async with db:
                    assistant_msg = Message(
                        id=str(uuid.uuid4()),
                        conversation_id=conv.id,
                        role="assistant",
                        content=full_response,
                        model=req.model or settings.OPENAI_DEFAULT_MODEL,
                    )
                    db.add(assistant_msg)
                    # Update user token count (rough)
                    current_user.tokens_used += len(full_response.split()) * 2
                    await db.commit()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
