# NeuroGPT Backend

FastAPI backend — AI orchestration, memory, RAG, tool calling, voice, auth.

## Architecture

```
main.py                 ← FastAPI app + router registration
core/
  config.py             ← Pydantic settings (env vars)
  auth.py               ← JWT auth + password hashing
api/
  auth.py               ← /auth/register, /auth/login, /auth/me
  chat.py               ← /chat (SSE streaming)
  upload.py             ← /upload (file ingestion)
  extras.py             ← /memory, /history, /voice, /search
agents/
  orchestrator.py       ← Main AI brain (memory+RAG+tools+LLM)
  llm_router.py         ← Model selection + OpenAI client
memory/
  engine.py             ← ChromaDB + PostgreSQL memory store
rag/
  pipeline.py           ← Document chunking + embedding + retrieval
tools/
  agent_tools.py        ← web_search, calculator, wikipedia, weather, python
database/
  models.py             ← SQLAlchemy async ORM models
```

## API Endpoints

| Method | Path                        | Description                        |
|--------|-----------------------------|------------------------------------|
| POST   | /auth/register              | Register user                      |
| POST   | /auth/login                 | Login → JWT token                  |
| GET    | /auth/me                    | Current user info                  |
| POST   | /chat                       | Stream chat response (SSE)         |
| POST   | /upload                     | Upload file for RAG                |
| GET    | /upload                     | List documents                     |
| DELETE | /upload/{id}                | Delete document                    |
| GET    | /memory                     | List memories                      |
| POST   | /memory                     | Create memory                      |
| DELETE | /memory/{id}                | Delete memory                      |
| GET    | /history                    | List conversations                 |
| GET    | /history/{id}               | Get conversation + messages        |
| DELETE | /history/{id}               | Delete conversation                |
| POST   | /voice/transcribe           | Whisper transcription              |
| POST   | /search                     | Semantic search                    |
| GET    | /health                     | Health check                       |

## Local Dev Setup

```bash
# 1. Clone and enter backend
cd neurogpt-backend

# 2. Create virtualenv
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

# 3. Install deps
pip install -r requirements.txt

# 4. Set env vars
cp .env.example .env
# Edit .env — set OPENAI_API_KEY

# 5. Start PostgreSQL (or skip for SQLite fallback)
docker run -d \
  --name neurogpt-pg \
  -e POSTGRES_USER=neurogpt \
  -e POSTGRES_PASSWORD=neurogpt \
  -e POSTGRES_DB=neurogpt \
  -p 5432:5432 \
  postgres:16-alpine

# 6. Run
uvicorn main:app --reload --port 8000

# API docs → http://localhost:8000/docs
```

## Docker (full stack)

```bash
# From project root (containing both frontend/ and backend/ folders)
cp neurogpt-backend/.env.example .env
# Edit .env — set OPENAI_API_KEY

docker-compose -f neurogpt-backend/docker-compose.yml up --build

# Frontend → http://localhost:3000
# Backend  → http://localhost:8000
# API docs → http://localhost:8000/docs
```

## Environment Variables

| Variable              | Required | Description                              |
|-----------------------|----------|------------------------------------------|
| OPENAI_API_KEY        | ✅       | Your OpenAI API key                      |
| DATABASE_URL          | ✅       | PostgreSQL async URL                     |
| SECRET_KEY            | ✅       | JWT signing secret (random 256-bit str)  |
| WEATHER_API_KEY       | ❌       | OpenWeatherMap key (weather tool)        |
| ELEVENLABS_API_KEY    | ❌       | ElevenLabs key (premium TTS)             |
| WHISPER_MODEL         | ❌       | tiny/base/small/medium (default: base)   |
| DEBUG                 | ❌       | Enable SQLAlchemy query logging          |

## Tools Available

| Tool             | Trigger keywords                       |
|------------------|----------------------------------------|
| web_search       | search, latest, current, news          |
| calculator       | calculate, compute, math, solve        |
| wikipedia_search | who is, what is, explain, tell me about|
| get_weather      | weather in, temperature, forecast      |
| run_python       | run code, execute, calculate with code |

## Notes
- All chat responses stream via SSE (`text/event-stream`)
- Memory extraction happens automatically after each turn
- RAG ingestion runs in background task (non-blocking)
- Auth is optional per endpoint — `/chat` requires Bearer token
