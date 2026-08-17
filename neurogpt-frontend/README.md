# NeuroGPT Frontend

Futuristic AI assistant UI — React + TypeScript + TailwindCSS + Framer Motion.

## Stack
- React 18 + TypeScript
- TailwindCSS (custom neuro theme)
- Framer Motion (animations)
- Zustand (state management, persisted)
- React Markdown + Syntax Highlighting
- Recharts (dashboard)
- react-hot-toast

## Pages
| Route        | Description                                     |
|--------------|-------------------------------------------------|
| `/`          | Landing page with animated orb, features, CTAs |
| `/chat`      | Full chat UI — streaming, voice, file upload    |
| `/dashboard` | Stats, activity charts, memory bank             |

## Local Dev
```bash
cp .env.example .env
npm install
npm run dev
# → http://localhost:3000
```

## Docker
```bash
docker build -t neurogpt-frontend .
docker run -p 80:80 neurogpt-frontend
```

## Docker Compose (with backend)
```yaml
version: '3.9'
services:
  frontend:
    build: ./frontend
    ports: ["3000:80"]
    depends_on: [backend]
  backend:
    build: ./backend
    ports: ["8000:8000"]
    environment:
      - OPENAI_API_KEY=${OPENAI_API_KEY}
```

## Key Features
- **Streaming responses** — connects to `/api/chat` SSE stream
- **Voice I/O** — Web Speech API (STT) + SpeechSynthesis (TTS)
- **Personality modes** — JARVIS, PRO, TUTOR, HACKER, FUNNY
- **Persistent memory** — Zustand + localStorage
- **File attachments** — prepends filename to message (backend handles RAG)
- **Markdown rendering** — tables, code blocks, inline code
- **Animated Orb** — reacts to listening/speaking/loading state

## Environment Variables
| Variable       | Default | Description               |
|----------------|---------|---------------------------|
| VITE_API_URL   | /api    | Backend API base URL      |

## Notes
- Auth token stored in `localStorage` as `neurogpt_token`
- All chat state persisted in `localStorage` via Zustand persist middleware
- Proxy in `vite.config.ts` forwards `/api/*` to `http://localhost:8000`
