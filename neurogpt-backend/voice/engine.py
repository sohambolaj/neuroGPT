"""
voice/engine.py
Full voice engine:
  - STT via OpenAI Whisper API (cloud) or local whisper (offline)
  - TTS via pyttsx3 (local) or ElevenLabs (premium)
  - Audio helpers
"""

import os
import io
import tempfile
import base64
from pathlib import Path
from loguru import logger
from openai import AsyncOpenAI
import httpx

from core.config import get_settings

settings = get_settings()


# ── STT: Speech-to-Text ───────────────────────────────────────────────

class WhisperSTT:
    """OpenAI Whisper API — cloud STT."""

    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

    async def transcribe(
        self,
        audio_bytes: bytes,
        filename: str = "audio.webm",
        language: str | None = None,
    ) -> dict:
        """
        Transcribe audio bytes to text.
        Returns: { text, language, duration }
        """
        with tempfile.NamedTemporaryFile(suffix=Path(filename).suffix or ".webm", delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name

        try:
            with open(tmp_path, "rb") as f:
                kwargs: dict = dict(
                    model="whisper-1",
                    file=f,
                    response_format="verbose_json",
                )
                if language:
                    kwargs["language"] = language

                response = await self.client.audio.transcriptions.create(**kwargs)

            return {
                "text":     getattr(response, "text", ""),
                "language": getattr(response, "language", "en"),
                "duration": getattr(response, "duration", 0.0),
                "segments": getattr(response, "segments", []),
            }
        except Exception as e:
            logger.error(f"[Whisper] transcription failed: {e}")
            raise
        finally:
            os.unlink(tmp_path)


class LocalWhisperSTT:
    """Local whisper via openai-whisper library (offline)."""

    def __init__(self):
        self._model = None

    def _load(self):
        if self._model is None:
            try:
                import whisper
                self._model = whisper.load_model(settings.WHISPER_MODEL)
                logger.info(f"[LocalWhisper] loaded model: {settings.WHISPER_MODEL}")
            except ImportError:
                logger.warning("[LocalWhisper] openai-whisper not installed, falling back to API")
                self._model = False
        return self._model

    async def transcribe(self, audio_bytes: bytes, filename: str = "audio.wav") -> dict:
        model = self._load()
        if not model:
            raise RuntimeError("Local whisper not available")

        import asyncio
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name

        try:
            # Run in thread pool to not block event loop
            loop = asyncio.get_event_loop()
            result = await loop.run_in_executor(None, lambda: model.transcribe(tmp_path))
            return {
                "text":     result.get("text", "").strip(),
                "language": result.get("language", "en"),
                "duration": 0.0,
                "segments": result.get("segments", []),
            }
        finally:
            os.unlink(tmp_path)


# ── TTS: Text-to-Speech ───────────────────────────────────────────────

class ElevenLabsTTS:
    """ElevenLabs premium TTS — returns mp3 bytes."""

    BASE_URL = "https://api.elevenlabs.io/v1"
    DEFAULT_VOICE = "21m00Tcm4TlvDq8ikWAM"  # Rachel

    def __init__(self):
        self.api_key = settings.ELEVENLABS_API_KEY

    async def synthesize(
        self,
        text: str,
        voice_id: str | None = None,
        stability: float = 0.5,
        similarity: float = 0.75,
    ) -> bytes:
        voice = voice_id or self.DEFAULT_VOICE
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                f"{self.BASE_URL}/text-to-speech/{voice}",
                headers={
                    "xi-api-key": self.api_key,
                    "Content-Type": "application/json",
                    "Accept": "audio/mpeg",
                },
                json={
                    "text": text,
                    "model_id": "eleven_monolingual_v1",
                    "voice_settings": {
                        "stability": stability,
                        "similarity_boost": similarity,
                    },
                },
            )
            resp.raise_for_status()
            return resp.content

    async def list_voices(self) -> list[dict]:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                f"{self.BASE_URL}/voices",
                headers={"xi-api-key": self.api_key},
            )
            resp.raise_for_status()
            data = resp.json()
            return [
                {"id": v["voice_id"], "name": v["name"], "labels": v.get("labels", {})}
                for v in data.get("voices", [])
            ]


class OpenAITTS:
    """OpenAI TTS API — fast, good quality."""

    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

    async def synthesize(
        self,
        text: str,
        voice: str = "alloy",       # alloy | echo | fable | onyx | nova | shimmer
        model: str = "tts-1",       # tts-1 | tts-1-hd
        speed: float = 1.0,
    ) -> bytes:
        """Returns mp3 audio bytes."""
        response = await self.client.audio.speech.create(
            model=model,
            voice=voice,
            input=text[:4096],
            speed=speed,
        )
        return response.content


# ── Voice Engine facade ───────────────────────────────────────────────

class VoiceEngine:
    """Unified voice engine. Picks best available STT/TTS backend."""

    def __init__(self):
        self.stt = WhisperSTT()
        self.tts_openai = OpenAITTS()
        self.tts_elevenlabs = ElevenLabsTTS() if settings.ELEVENLABS_API_KEY else None

    async def transcribe(
        self,
        audio_bytes: bytes,
        filename: str = "audio.webm",
        language: str | None = None,
    ) -> dict:
        return await self.stt.transcribe(audio_bytes, filename, language)

    async def synthesize(
        self,
        text: str,
        provider: str = "openai",   # openai | elevenlabs
        voice: str = "alloy",
        speed: float = 1.0,
    ) -> tuple[bytes, str]:
        """
        Returns (audio_bytes, mime_type).
        mime_type: audio/mpeg for mp3.
        """
        # Strip markdown for clean TTS
        clean = self._strip_markdown(text)[:1500]

        if provider == "elevenlabs" and self.tts_elevenlabs:
            audio = await self.tts_elevenlabs.synthesize(clean, voice_id=voice)
        else:
            audio = await self.tts_openai.synthesize(clean, voice=voice, speed=speed)

        return audio, "audio/mpeg"

    def _strip_markdown(self, text: str) -> str:
        import re
        text = re.sub(r'#{1,6}\s+', '', text)
        text = re.sub(r'\*\*(.+?)\*\*', r'\1', text)
        text = re.sub(r'\*(.+?)\*', r'\1', text)
        text = re.sub(r'`{3}[\s\S]*?`{3}', 'code block.', text)
        text = re.sub(r'`(.+?)`', r'\1', text)
        text = re.sub(r'\[(.+?)\]\(.+?\)', r'\1', text)
        text = re.sub(r'^\s*[-*+]\s+', '', text, flags=re.MULTILINE)
        text = re.sub(r'\n{2,}', '. ', text)
        text = text.strip()
        return text


# Singleton
_engine: VoiceEngine | None = None


def get_voice_engine() -> VoiceEngine:
    global _engine
    if _engine is None:
        _engine = VoiceEngine()
    return _engine
