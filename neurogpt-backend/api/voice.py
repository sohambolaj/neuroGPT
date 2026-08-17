"""
api/voice.py
Voice API routes:
  POST /voice/transcribe   — audio → text (Whisper)
  POST /voice/synthesize   — text → audio (OpenAI TTS / ElevenLabs)
  GET  /voice/voices       — list available TTS voices
  POST /voice/chat         — voice-in, voice-out full pipeline
"""

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from fastapi.responses import Response
from pydantic import BaseModel
from typing import Optional
import base64

from database.models import User
from core.auth import get_current_user
from voice.engine import get_voice_engine
from agents.orchestrator import get_orchestrator
from core.config import get_settings

settings = get_settings()
router = APIRouter(prefix="/voice", tags=["voice"])

ALLOWED_AUDIO_TYPES = {
    "audio/webm", "audio/wav", "audio/mp3", "audio/mpeg",
    "audio/ogg", "audio/m4a", "audio/x-m4a", "audio/mp4",
    "video/webm",  # Chrome records as video/webm sometimes
}


# ── STT: Transcribe ──────────────────────────────────────────────────

@router.post("/transcribe")
async def transcribe(
    file: UploadFile = File(...),
    language: Optional[str] = Query(None, description="ISO 639-1 language code e.g. 'en', 'es'"),
    current_user: User = Depends(get_current_user),
):
    """
    Transcribe uploaded audio to text via Whisper.
    Accepts: webm, wav, mp3, ogg, m4a
    """
    content = await file.read()

    if not content:
        raise HTTPException(status_code=400, detail="Empty audio file")

    size_mb = len(content) / (1024 * 1024)
    if size_mb > 25:
        raise HTTPException(status_code=400, detail="Audio file too large. Max 25MB.")

    engine = get_voice_engine()
    try:
        result = await engine.transcribe(
            audio_bytes=content,
            filename=file.filename or "audio.webm",
            language=language,
        )
        return {
            "text":     result["text"],
            "language": result["language"],
            "duration": result["duration"],
            "word_count": len(result["text"].split()),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")


# ── TTS: Synthesize ──────────────────────────────────────────────────

class SynthesizeRequest(BaseModel):
    text: str
    provider: str = "openai"         # openai | elevenlabs
    voice: str = "alloy"             # openai: alloy|echo|fable|onyx|nova|shimmer
    speed: float = 1.0               # 0.25 – 4.0
    return_base64: bool = False      # if True, return JSON with base64; else raw audio


@router.post("/synthesize")
async def synthesize(
    req: SynthesizeRequest,
    current_user: User = Depends(get_current_user),
):
    """
    Convert text to speech. Returns audio/mpeg binary or base64 JSON.
    """
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text is empty")

    if len(req.text) > 4096:
        raise HTTPException(status_code=400, detail="Text too long. Max 4096 chars.")

    if req.provider == "elevenlabs" and not settings.ELEVENLABS_API_KEY:
        raise HTTPException(status_code=400, detail="ElevenLabs API key not configured.")

    engine = get_voice_engine()
    try:
        audio_bytes, mime_type = await engine.synthesize(
            text=req.text,
            provider=req.provider,
            voice=req.voice,
            speed=max(0.25, min(4.0, req.speed)),
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Synthesis failed: {str(e)}")

    if req.return_base64:
        return {
            "audio_base64": base64.b64encode(audio_bytes).decode(),
            "mime_type": mime_type,
            "size_bytes": len(audio_bytes),
        }

    return Response(
        content=audio_bytes,
        media_type=mime_type,
        headers={
            "Content-Disposition": 'inline; filename="speech.mp3"',
            "Cache-Control": "no-cache",
        },
    )


# ── Voices list ──────────────────────────────────────────────────────

@router.get("/voices")
async def list_voices(
    provider: str = Query("openai", description="openai | elevenlabs"),
    current_user: User = Depends(get_current_user),
):
    """List available TTS voices for a provider."""
    if provider == "openai":
        return {
            "provider": "openai",
            "voices": [
                { "id": "alloy",   "name": "Alloy",   "description": "Neutral, balanced" },
                { "id": "echo",    "name": "Echo",    "description": "Clear, male" },
                { "id": "fable",   "name": "Fable",   "description": "Warm, storytelling" },
                { "id": "onyx",    "name": "Onyx",    "description": "Deep, authoritative" },
                { "id": "nova",    "name": "Nova",    "description": "Bright, female" },
                { "id": "shimmer", "name": "Shimmer", "description": "Soft, gentle" },
            ],
        }
    elif provider == "elevenlabs":
        if not settings.ELEVENLABS_API_KEY:
            raise HTTPException(status_code=400, detail="ElevenLabs API key not set.")
        engine = get_voice_engine()
        try:
            voices = await engine.tts_elevenlabs.list_voices()
            return {"provider": "elevenlabs", "voices": voices}
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to fetch voices: {e}")
    else:
        raise HTTPException(status_code=400, detail="Unknown provider. Use 'openai' or 'elevenlabs'.")


# ── Voice chat: audio-in → text → AI → audio-out ────────────────────

class VoiceChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    personality: str = "jarvis"
    tts_voice: str = "alloy"
    tts_provider: str = "openai"
    tts_speed: float = 1.0
    memory_enabled: bool = True
    rag_enabled: bool = True


@router.post("/chat")
async def voice_chat(
    file: UploadFile = File(...),
    conversation_id: Optional[str] = Query(None),
    personality: str = Query("jarvis"),
    tts_voice: str = Query("alloy"),
    tts_provider: str = Query("openai"),
    tts_speed: float = Query(1.0),
    current_user: User = Depends(get_current_user),
):
    """
    Full voice pipeline:
    1. Transcribe audio → text
    2. Run AI orchestrator
    3. Synthesize response → audio
    Returns JSON with transcript, ai_text, and base64 audio
    """
    # 1. STT
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio")

    engine = get_voice_engine()

    try:
        stt_result = await engine.transcribe(
            audio_bytes=audio_bytes,
            filename=file.filename or "audio.webm",
        )
        user_text = stt_result["text"].strip()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"STT failed: {e}")

    if not user_text:
        return {
            "user_text": "",
            "ai_text": "",
            "audio_base64": None,
            "error": "No speech detected",
        }

    # 2. AI response (non-streaming for voice)
    orchestrator = get_orchestrator()
    ai_text = ""
    async for token in orchestrator.stream_response(
        user_id=current_user.id,
        user_message=user_text,
        history=[],
        personality=personality,
        memory_enabled=True,
        rag_enabled=True,
        use_tools=True,
    ):
        ai_text += token

    if not ai_text:
        return {
            "user_text": user_text,
            "ai_text": "",
            "audio_base64": None,
            "error": "AI returned empty response",
        }

    # 3. TTS
    try:
        audio_bytes_out, mime_type = await engine.synthesize(
            text=ai_text,
            provider=tts_provider,
            voice=tts_voice,
            speed=tts_speed,
        )
        audio_b64 = base64.b64encode(audio_bytes_out).decode()
    except Exception as e:
        audio_b64 = None

    return {
        "user_text":    user_text,
        "ai_text":      ai_text,
        "audio_base64": audio_b64,
        "mime_type":    "audio/mpeg",
        "stt_language": stt_result.get("language", "en"),
        "duration_s":   stt_result.get("duration", 0),
    }
