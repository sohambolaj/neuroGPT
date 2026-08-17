import os
import uuid
import aiofiles
from pathlib import Path
from loguru import logger

import chromadb
from chromadb.config import Settings as ChromaSettings

from core.config import get_settings
from agents.llm_router import get_llm_router

settings = get_settings()


def _chunk_text(text: str, chunk_size: int = 800, overlap: int = 100) -> list[str]:
    """Split text into overlapping chunks."""
    words = text.split()
    chunks = []
    i = 0
    while i < len(words):
        chunk_words = words[i : i + chunk_size]
        chunks.append(" ".join(chunk_words))
        i += chunk_size - overlap
    return [c for c in chunks if len(c.strip()) > 50]


async def _extract_text(file_path: str, file_ext: str) -> str:
    """Extract raw text from a file."""
    text = ""

    if file_ext == ".txt":
        async with aiofiles.open(file_path, "r", errors="ignore") as f:
            text = await f.read()

    elif file_ext == ".pdf":
        try:
            from pypdf import PdfReader
            reader = PdfReader(file_path)
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception as e:
            logger.error(f"[RAG] PDF extraction failed: {e}")

    elif file_ext == ".docx":
        try:
            from docx import Document
            doc = Document(file_path)
            text = "\n".join(p.text for p in doc.paragraphs)
        except Exception as e:
            logger.error(f"[RAG] DOCX extraction failed: {e}")

    elif file_ext in (".png", ".jpg", ".jpeg"):
        try:
            import pytesseract
            from PIL import Image
            img = Image.open(file_path)
            text = pytesseract.image_to_string(img)
        except Exception as e:
            logger.warning(f"[RAG] OCR failed (pytesseract not installed?): {e}")
            text = f"[Image file: {os.path.basename(file_path)}]"

    return text.strip()


class RAGPipeline:
    """Upload → Extract → Chunk → Embed → Store → Retrieve."""

    RAG_COLLECTION = "neurogpt_rag"

    def __init__(self):
        self.chroma_client = chromadb.PersistentClient(
            path=settings.CHROMA_PERSIST_DIR,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        self.collection = self.chroma_client.get_or_create_collection(
            name=self.RAG_COLLECTION,
            metadata={"hnsw:space": "cosine"},
        )
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    async def ingest(
        self,
        user_id: str,
        document_id: str,
        file_path: str,
        file_ext: str,
    ) -> int:
        """Extract text, chunk, embed, and store in ChromaDB. Returns chunk count."""
        logger.info(f"[RAG] ingesting doc={document_id} type={file_ext}")

        text = await _extract_text(file_path, file_ext)
        if not text:
            logger.warning(f"[RAG] No text extracted from {file_path}")
            return 0

        chunks = _chunk_text(text)
        if not chunks:
            return 0

        llm = get_llm_router()
        chunk_ids = [f"{document_id}_{i}" for i in range(len(chunks))]
        metadatas = [
            {
                "user_id": user_id,
                "document_id": document_id,
                "chunk_index": i,
                "file_ext": file_ext,
            }
            for i in range(len(chunks))
        ]

        # Batch embed (OpenAI supports up to 100 texts per call)
        embeddings = []
        batch_size = 50
        for i in range(0, len(chunks), batch_size):
            batch = chunks[i : i + batch_size]
            for text_chunk in batch:
                try:
                    emb = await llm.embed(text_chunk)
                    embeddings.append(emb)
                except Exception as e:
                    logger.warning(f"[RAG] embed failed for chunk: {e}")
                    embeddings.append(None)

        # Filter out failed embeddings
        valid = [(cid, chunk, emb, meta) for cid, chunk, emb, meta in zip(chunk_ids, chunks, embeddings, metadatas) if emb is not None]
        if not valid:
            # Store without embeddings
            self.collection.add(
                ids=chunk_ids,
                documents=chunks,
                metadatas=metadatas,
            )
        else:
            vids, vchunks, vembs, vmeta = zip(*valid)
            self.collection.add(
                ids=list(vids),
                embeddings=list(vembs),
                documents=list(vchunks),
                metadatas=list(vmeta),
            )

        logger.info(f"[RAG] stored {len(valid)} chunks for doc={document_id}")
        return len(chunks)

    async def retrieve(
        self,
        user_id: str,
        query: str,
        top_k: int | None = None,
        document_ids: list[str] | None = None,
    ) -> list[dict]:
        """Semantic search over user's documents."""
        top_k = top_k or settings.MAX_RAG_CHUNKS
        llm = get_llm_router()

        try:
            query_embedding = await llm.embed(query)
            where: dict = {"user_id": user_id}
            if document_ids:
                where["document_id"] = {"$in": document_ids}

            results = self.collection.query(
                query_embeddings=[query_embedding],
                n_results=min(top_k, max(1, self.collection.count())),
                where=where,
                include=["documents", "metadatas", "distances"],
            )

            chunks = []
            docs = results.get("documents", [[]])[0]
            metas = results.get("metadatas", [[]])[0]
            dists = results.get("distances", [[]])[0]

            for doc, meta, dist in zip(docs, metas, dists):
                chunks.append({
                    "content": doc,
                    "document_id": meta.get("document_id", ""),
                    "chunk_index": meta.get("chunk_index", 0),
                    "relevance": round(1 - dist, 3),
                })

            logger.debug(f"[RAG] retrieved {len(chunks)} chunks for query: {query[:40]}")
            return chunks

        except Exception as e:
            logger.warning(f"[RAG] retrieval failed: {e}")
            return []

    def build_context(self, chunks: list[dict]) -> str:
        if not chunks:
            return ""
        parts = []
        for i, chunk in enumerate(chunks, 1):
            parts.append(f"[Document chunk {i} | relevance: {chunk['relevance']}]\n{chunk['content']}")
        return "\n\n".join(parts)

    async def delete_document(self, document_id: str):
        """Remove all chunks for a document from ChromaDB."""
        try:
            results = self.collection.get(where={"document_id": document_id})
            if results["ids"]:
                self.collection.delete(ids=results["ids"])
                logger.info(f"[RAG] deleted {len(results['ids'])} chunks for doc={document_id}")
        except Exception as e:
            logger.warning(f"[RAG] delete failed: {e}")


# Singleton
_rag: RAGPipeline | None = None


def get_rag_pipeline() -> RAGPipeline:
    global _rag
    if _rag is None:
        _rag = RAGPipeline()
    return _rag
