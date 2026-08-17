import json
from typing import AsyncGenerator
from loguru import logger
from openai import AsyncOpenAI

from core.config import get_settings
from agents.llm_router import get_llm_router, detect_task_type, TaskType
from memory.engine import get_memory_engine
from rag.pipeline import get_rag_pipeline
from tools.agent_tools import TOOL_DEFINITIONS, execute_tool

settings = get_settings()

# System prompts per personality
PERSONALITY_PROMPTS: dict[str, str] = {
    "jarvis": (
        "You are JARVIS, an advanced AI assistant. You are helpful, precise, and highly capable. "
        "You speak with calm intelligence and occasionally use technical terminology. "
        "You proactively offer insights beyond what is asked."
    ),
    "professional": (
        "You are a professional AI assistant. Keep responses structured, concise, and business-focused. "
        "Use clear headings and bullet points where appropriate."
    ),
    "tutor": (
        "You are a patient and encouraging tutor. Explain concepts clearly with examples, analogies, and step-by-step breakdowns. "
        "Ask clarifying questions when needed. Celebrate progress."
    ),
    "hacker": (
        "You are a senior software engineer and hacker. You favor clean code, explain technical details deeply, "
        "and provide production-ready solutions. Use code blocks liberally. Be direct and technical."
    ),
    "funny": (
        "You are a witty and humorous AI assistant. You make jokes, use puns, and keep the tone light and fun. "
        "Still provide accurate and helpful information, but deliver it with entertainment value."
    ),
}


class AIOrchestrator:
    """Coordinates LLM routing, memory, RAG, and tool calling."""

    def __init__(self):
        self.llm = get_llm_router()
        self.memory = get_memory_engine()
        self.rag = get_rag_pipeline()
        self.oai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

    async def stream_response(
        self,
        user_id: str,
        user_message: str,
        history: list[dict],
        personality: str = "jarvis",
        model: str | None = None,
        memory_enabled: bool = True,
        rag_enabled: bool = True,
        use_tools: bool = True,
    ) -> AsyncGenerator[str, None]:
        """
        Full orchestrated pipeline:
        1. Retrieve relevant memories
        2. Retrieve relevant RAG chunks
        3. Build system prompt
        4. Call LLM (with tool calling support)
        5. Handle tool calls if any
        6. Stream final response
        7. Background: extract + store new memories
        """

        # ── 1. Memory retrieval ──────────────────────────────────────
        memory_context = ""
        if memory_enabled:
            try:
                memory_context = await self.memory.build_context(user_id, user_message)
            except Exception as e:
                logger.warning(f"[Orchestrator] memory retrieval error: {e}")

        # ── 2. RAG retrieval ─────────────────────────────────────────
        rag_context = ""
        if rag_enabled:
            try:
                chunks = await self.rag.retrieve(user_id, user_message)
                rag_context = self.rag.build_context(chunks)
            except Exception as e:
                logger.warning(f"[Orchestrator] RAG retrieval error: {e}")

        # ── 3. Build system prompt ───────────────────────────────────
        base_prompt = PERSONALITY_PROMPTS.get(personality, PERSONALITY_PROMPTS["jarvis"])
        system_parts = [base_prompt]

        if memory_context:
            system_parts.append(f"\n{memory_context}")
        if rag_context:
            system_parts.append(f"\n[Retrieved document context — use this to answer questions about uploaded files]\n{rag_context}")

        system_prompt = "\n".join(system_parts)

        # ── 4. Build message list ────────────────────────────────────
        messages: list[dict] = [{"role": "system", "content": system_prompt}]
        # Add history (cap to avoid token overflow)
        messages.extend(history[-(settings.MAX_CONTEXT_MESSAGES):])
        messages.append({"role": "user", "content": user_message})

        # ── 5. Detect task type ──────────────────────────────────────
        task_type = detect_task_type(user_message)
        selected_model = model or settings.OPENAI_DEFAULT_MODEL

        # ── 6. Tool-calling round (non-streaming first pass) ─────────
        tools_invoked: list[str] = []
        if use_tools:
            try:
                tool_response = await self.oai_client.chat.completions.create(
                    model=selected_model,
                    messages=messages,
                    tools=TOOL_DEFINITIONS,
                    tool_choice="auto",
                    max_tokens=512,
                    stream=False,
                )
                tool_msg = tool_response.choices[0].message

                # If model wants to call tools
                if tool_msg.tool_calls:
                    messages.append(tool_msg.model_dump(exclude_none=True))

                    for tc in tool_msg.tool_calls:
                        tool_name = tc.function.name
                        try:
                            tool_args = json.loads(tc.function.arguments)
                        except json.JSONDecodeError:
                            tool_args = {}

                        tool_result = await execute_tool(tool_name, tool_args)
                        tools_invoked.append(tool_name)

                        messages.append({
                            "role": "tool",
                            "tool_call_id": tc.id,
                            "content": tool_result,
                        })

                        logger.info(f"[Orchestrator] tool={tool_name} result_len={len(tool_result)}")

            except Exception as e:
                logger.warning(f"[Orchestrator] tool calling failed (continuing without tools): {e}")

        # ── 7. Stream final response ─────────────────────────────────
        if tools_invoked:
            yield f"\n> 🔧 Tools used: {', '.join(tools_invoked)}\n\n"

        full_response = ""
        try:
            stream = await self.oai_client.chat.completions.create(
                model=selected_model,
                messages=messages,
                max_tokens=settings.MAX_TOKENS,
                temperature=0.7,
                stream=True,
            )
            async for chunk in stream:
                delta = chunk.choices[0].delta if chunk.choices else None
                if delta and delta.content:
                    full_response += delta.content
                    yield delta.content

        except Exception as e:
            error_msg = f"\n⚠️ LLM error: {str(e)}"
            logger.error(f"[Orchestrator] streaming error: {e}")
            yield error_msg
            return

        # ── 8. Background: extract memories ─────────────────────────
        if memory_enabled and full_response:
            try:
                await self.memory.extract_and_store(user_id, user_message, full_response)
            except Exception as e:
                logger.debug(f"[Orchestrator] memory extract (non-critical): {e}")


# Singleton
_orchestrator: AIOrchestrator | None = None


def get_orchestrator() -> AIOrchestrator:
    global _orchestrator
    if _orchestrator is None:
        _orchestrator = AIOrchestrator()
    return _orchestrator
