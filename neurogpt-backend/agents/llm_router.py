from enum import Enum
from openai import AsyncOpenAI
from core.config import get_settings
from loguru import logger

settings = get_settings()


class TaskType(str, Enum):
    GENERAL = "general"
    CODING = "coding"
    SUMMARIZE = "summarize"
    FAST = "fast"
    VISION = "vision"


# Model routing table
MODEL_ROUTES: dict[TaskType, str] = {
    TaskType.GENERAL:   settings.OPENAI_DEFAULT_MODEL,   # gpt-4-turbo-preview
    TaskType.CODING:    "gpt-4-turbo-preview",           # best for code
    TaskType.SUMMARIZE: settings.OPENAI_FAST_MODEL,      # gpt-3.5-turbo (cheap)
    TaskType.FAST:      settings.OPENAI_FAST_MODEL,
    TaskType.VISION:    "gpt-4-turbo",                   # vision capable
}

# Keywords that trigger specific task routing
CODING_KEYWORDS = {
    "code", "function", "class", "debug", "error", "bug", "script",
    "python", "javascript", "typescript", "sql", "html", "css",
    "algorithm", "implement", "write a", "fix this", "refactor",
}
SUMMARIZE_KEYWORDS = {
    "summarize", "summary", "tldr", "brief", "overview", "short",
    "condense", "extract key", "main points",
}


def detect_task_type(message: str, has_image: bool = False) -> TaskType:
    """Detect what kind of task this is to route to the right model."""
    if has_image:
        return TaskType.VISION

    lower = message.lower()

    if any(kw in lower for kw in CODING_KEYWORDS):
        return TaskType.CODING

    if any(kw in lower for kw in SUMMARIZE_KEYWORDS):
        return TaskType.SUMMARIZE

    # Short messages → fast model
    if len(message.split()) < 10:
        return TaskType.FAST

    return TaskType.GENERAL


def get_model_for_task(task: TaskType, override: str | None = None) -> str:
    if override:
        return override
    return MODEL_ROUTES.get(task, settings.OPENAI_DEFAULT_MODEL)


class LLMRouter:
    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

    async def stream_chat(
        self,
        messages: list[dict],
        model: str | None = None,
        task_type: TaskType = TaskType.GENERAL,
        max_tokens: int | None = None,
        temperature: float = 0.7,
        tools: list[dict] | None = None,
    ):
        """Stream tokens from OpenAI. Yields raw delta strings."""
        selected_model = model or get_model_for_task(task_type)
        max_tokens = max_tokens or settings.MAX_TOKENS

        logger.debug(f"[LLM] model={selected_model} task={task_type} msgs={len(messages)}")

        kwargs: dict = dict(
            model=selected_model,
            messages=messages,
            max_tokens=max_tokens,
            temperature=temperature,
            stream=True,
        )
        if tools:
            kwargs["tools"] = tools
            kwargs["tool_choice"] = "auto"

        stream = await self.client.chat.completions.create(**kwargs)

        async for chunk in stream:
            delta = chunk.choices[0].delta if chunk.choices else None
            if delta and delta.content:
                yield delta.content

    async def chat(
        self,
        messages: list[dict],
        model: str | None = None,
        task_type: TaskType = TaskType.GENERAL,
        max_tokens: int | None = None,
        temperature: float = 0.7,
    ) -> str:
        """Non-streaming single response."""
        selected_model = model or get_model_for_task(task_type)
        resp = await self.client.chat.completions.create(
            model=selected_model,
            messages=messages,
            max_tokens=max_tokens or settings.MAX_TOKENS,
            temperature=temperature,
            stream=False,
        )
        return resp.choices[0].message.content or ""

    async def embed(self, text: str) -> list[float]:
        """Generate embedding for text."""
        response = await self.client.embeddings.create(
            model=settings.OPENAI_EMBEDDING_MODEL,
            input=text,
        )
        return response.data[0].embedding


# Singleton
_router: LLMRouter | None = None


def get_llm_router() -> LLMRouter:
    global _router
    if _router is None:
        _router = LLMRouter()
    return _router
