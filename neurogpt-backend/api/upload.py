import os
import uuid
import aiofiles
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database.models import Document, get_db, User
from core.auth import get_current_user
from core.config import get_settings
from rag.pipeline import get_rag_pipeline

settings = get_settings()
router = APIRouter(prefix="/upload", tags=["upload"])

os.makedirs(settings.UPLOAD_DIR, exist_ok=True)


async def _process_document(document_id: str, user_id: str, file_path: str, file_ext: str):
    """Background task: ingest document into RAG pipeline."""
    from database.models import AsyncSessionLocal
    rag = get_rag_pipeline()

    async with AsyncSessionLocal() as db:
        try:
            chunk_count = await rag.ingest(user_id, document_id, file_path, file_ext)

            result = await db.execute(select(Document).where(Document.id == document_id))
            doc = result.scalar_one_or_none()
            if doc:
                doc.chunk_count = chunk_count
                doc.status = "ready" if chunk_count > 0 else "error"
                await db.commit()
        except Exception as e:
            result = await db.execute(select(Document).where(Document.id == document_id))
            doc = result.scalar_one_or_none()
            if doc:
                doc.status = "error"
                await db.commit()


@router.post("")
async def upload_file(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Validate extension
    original_name = file.filename or "unnamed"
    file_ext = Path(original_name).suffix.lower()

    if file_ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File type not supported. Allowed: {', '.join(settings.ALLOWED_EXTENSIONS)}",
        )

    # Check file size
    content = await file.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > settings.MAX_UPLOAD_SIZE_MB:
        raise HTTPException(status_code=400, detail=f"File too large. Max {settings.MAX_UPLOAD_SIZE_MB}MB.")

    # Save to disk
    doc_id = str(uuid.uuid4())
    safe_name = f"{doc_id}{file_ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, safe_name)

    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    # Create DB record
    doc = Document(
        id=doc_id,
        user_id=current_user.id,
        filename=safe_name,
        original_name=original_name,
        file_type=file_ext,
        file_size=len(content),
        status="processing",
    )
    db.add(doc)
    await db.commit()

    # Background ingestion
    background_tasks.add_task(_process_document, doc_id, current_user.id, file_path, file_ext)

    return {
        "document_id": doc_id,
        "filename": original_name,
        "file_type": file_ext,
        "size_kb": round(len(content) / 1024, 2),
        "status": "processing",
        "message": "File uploaded. Processing in background...",
    }


@router.get("")
async def list_documents(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document)
        .where(Document.user_id == current_user.id)
        .order_by(Document.created_at.desc())
    )
    docs = result.scalars().all()
    return [
        {
            "id": d.id,
            "filename": d.original_name,
            "file_type": d.file_type,
            "size_kb": round(d.file_size / 1024, 2),
            "chunk_count": d.chunk_count,
            "status": d.status,
            "created_at": d.created_at,
        }
        for d in docs
    ]


@router.delete("/{document_id}")
async def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(Document.id == document_id, Document.user_id == current_user.id)
    )
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Remove from RAG
    rag = get_rag_pipeline()
    await rag.delete_document(document_id)

    # Remove file
    file_path = os.path.join(settings.UPLOAD_DIR, doc.filename)
    if os.path.exists(file_path):
        os.remove(file_path)

    await db.delete(doc)
    await db.commit()

    return {"message": "Document deleted"}
