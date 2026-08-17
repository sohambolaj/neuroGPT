import chromadb
from chromadb.config import Settings as ChromaSettings
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from loguru import logger
import uuid
from datetime import datetime

from core.config import get_settings
from database.models import Memory
from agents.llm_router import get_llm_router

settings = get_settings()


class MemoryEngine:
    """Manages short-term, long-term, and semantic memory."""

    def __init__(self):
        self.chroma_client = chromadb.PersistentClient(
            path=settings.CHROMA_PERSIST_DIR,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        self.collection = self.chroma_client.get_or_create_collection(
            name=settings.CHROMA_COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )

    # ── Store memory ─────────────────────────────────────────────────

    async def store(
        self,
        user_id: str,
        content: str,
        memory_type: str = "fact",
        db: AsyncSession | None = None,
    ) -> str:
        """Embed and store a memory in ChromaDB + PostgreSQL."""
        memory_id = str(uuid.uuid4())
        llm = get_llm_router()

        try:
            embedding = await llm.embed(content)
        except Exception as e:
            logger.warning(f"[Memory] Embedding failed: {e}")
            embedding = None

        # Store in ChromaDB
        chroma_meta = {
            "user_id": user_id,
            "memory_type": memory_type,
            "created_at": datetime.utcnow().isoformat(),
        }
        if embedding:
            self.collection.add(
                ids=[memory_id],
                embeddings=[embedding],
                documents=[content],
                metadatas=[chroma_meta],
            )
        else:
            self.collection.add(
                ids=[memory_id],
                documents=[content],
                metadatas=[chroma_meta],
            )

        # Store in PostgreSQL
        if db:
            mem = Memory(
                id=memory_id,
                user_id=user_id,
                content=content,
                memory_type=memory_type,
                embedding_id=memory_id,
            )
            db.add(mem)
            await db.commit()

        logger.debug(f"[Memory] stored {memory_type} for user={user_id}: {content[:60]}")
        return memory_id

    # ── Retrieve relevant memories ───────────────────────────────────

    async def retrieve(
        self,
        user_id: str,
        query: str,
        top_k: int | None = None,
    ) -> list[str]:
        """Semantic search for relevant memories."""
        top_k = top_k or settings.MAX_MEMORY_RESULTS
        llm = get_llm_router()

        try:
            query_embedding = await llm.embed(query)
            results = self.collection.query(
                query_embeddings=[query_embedding],
                n_results=min(top_k, self.collection.count()),
                where={"user_id": user_id},
            )
            docs = results.get("documents", [[]])[0]
            logger.debug(f"[Memory] retrieved {len(docs)} memories for query: {query[:40]}")
            return docs
        except Exception as e:
            logger.warning(f"[Memory] retrieval failed: {e}")
            return []

    # ── Extract memories from conversation ───────────────────────────

    async def extract_and_store(
        self,
        user_id: str,
        user_message: str,
        assistant_message: str,
        db: AsyncSession | None = None,
    ):
        """Use LLM to extract memorable facts from a conversation turn."""
        llm = get_llm_router()
        prompt = f"""Extract important facts, preferences, or context from this conversation turn.
Only extract if there is genuinely memorable information (preferences, personal facts, stated goals).
Return ONLY a JSON list of strings, or empty list [].

User: {user_message}
Assistant: {assistant_message}

Return format: ["memory 1", "memory 2"] or []"""

        try:
            response = await llm.chat(
                messages=[{"role": "user", "content": prompt}],
                task_type="fast",
                max_tokens=200,
                temperature=0,
            )
            import json
            memories = json.loads(response.strip())
            if isinstance(memories, list):
                for mem in memories[:3]:  # cap at 3 per turn
                    if isinstance(mem, str) and len(mem) > 10:
                        await self.store(user_id, mem, "fact", db)
        except Exception as e:
            logger.debug(f"[Memory] extract failed (non-critical): {e}")

    # ── Build memory context string ──────────────────────────────────

    async def build_context(self, user_id: str, query: str) -> str:
        memories = await self.retrieve(user_id, query)
        if not memories:
            return ""
        formatted = "\n".join(f"- {m}" for m in memories)
        return f"[Relevant memories about this user]\n{formatted}\n"

    # ── List all memories for user ───────────────────────────────────

    async def list_memories(self, user_id: str, db: AsyncSession) -> list[Memory]:
        result = await db.execute(
            select(Memory).where(Memory.user_id == user_id).order_by(Memory.created_at.desc())
        )
        return list(result.scalars().all())

    async def delete_memory(self, memory_id: str, user_id: str, db: AsyncSession):
        result = await db.execute(
            select(Memory).where(Memory.id == memory_id, Memory.user_id == user_id)
        )
        mem = result.scalar_one_or_none()
        if mem:
            try:
                self.collection.delete(ids=[memory_id])
            except Exception:
                pass
            await db.delete(mem)
            await db.commit()


# Singleton
_memory_engine: MemoryEngine | None = None


def get_memory_engine() -> MemoryEngine:
    global _memory_engine
    if _memory_engine is None:
        _memory_engine = MemoryEngine()
    return _memory_engine
