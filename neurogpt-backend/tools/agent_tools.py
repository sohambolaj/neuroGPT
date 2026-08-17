import ast
import math
import io
import sys
import httpx
from loguru import logger
from core.config import get_settings

settings = get_settings()


# ── Tool definitions (OpenAI format) ────────────────────────────────

TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "web_search",
            "description": "Search the web for current information, news, or facts.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Search query"}
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "calculator",
            "description": "Evaluate a mathematical expression. Use for arithmetic, algebra, or numeric computations.",
            "parameters": {
                "type": "object",
                "properties": {
                    "expression": {"type": "string", "description": "Math expression to evaluate e.g. '2 ** 10 + sqrt(144)'"}
                },
                "required": ["expression"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "wikipedia_search",
            "description": "Search Wikipedia for factual information about a topic.",
            "parameters": {
                "type": "object",
                "properties": {
                    "topic": {"type": "string", "description": "Topic to search on Wikipedia"}
                },
                "required": ["topic"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get current weather for a city.",
            "parameters": {
                "type": "object",
                "properties": {
                    "city": {"type": "string", "description": "City name e.g. 'London' or 'New York'"}
                },
                "required": ["city"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "run_python",
            "description": "Execute Python code safely and return the output. Use for data processing, calculations, or demonstrations.",
            "parameters": {
                "type": "object",
                "properties": {
                    "code": {"type": "string", "description": "Python code to execute"}
                },
                "required": ["code"],
            },
        },
    },
]


# ── Tool implementations ─────────────────────────────────────────────

async def tool_web_search(query: str) -> str:
    """DuckDuckGo search."""
    try:
        from duckduckgo_search import DDGS
        with DDGS() as ddgs:
            results = list(ddgs.text(query, max_results=4))
        if not results:
            return f"No results found for: {query}"
        parts = []
        for r in results:
            parts.append(f"**{r.get('title', '')}**\n{r.get('body', '')}\nURL: {r.get('href', '')}")
        return "\n\n".join(parts)
    except Exception as e:
        logger.warning(f"[Tool:web_search] failed: {e}")
        return f"Web search failed: {str(e)}"


def tool_calculator(expression: str) -> str:
    """Safe math evaluator."""
    try:
        # Sanitize — only allow math operations
        allowed = set("0123456789+-*/.() **%sqrt pilog")
        clean = expression.replace("sqrt", "math.sqrt").replace("pi", "math.pi").replace("log", "math.log")

        # Parse and evaluate
        tree = ast.parse(clean, mode="eval")
        for node in ast.walk(tree):
            if isinstance(node, ast.Call):
                if not (isinstance(node.func, ast.Attribute) and node.func.value.id == "math"):
                    raise ValueError("Function calls not allowed")
        result = eval(compile(tree, "<string>", "eval"), {"math": math, "__builtins__": {}})
        return f"Result: {result}"
    except Exception as e:
        return f"Calculator error: {str(e)}"


async def tool_wikipedia(topic: str) -> str:
    """Wikipedia summary."""
    try:
        import wikipediaapi
        wiki = wikipediaapi.Wikipedia("NeuroGPT/1.0 (contact@neurogpt.ai)", "en")
        page = wiki.page(topic)
        if not page.exists():
            return f"No Wikipedia article found for: {topic}"
        summary = page.summary[:1500]
        return f"**{page.title}**\n\n{summary}\n\nURL: {page.fullurl}"
    except Exception as e:
        logger.warning(f"[Tool:wikipedia] failed: {e}")
        return f"Wikipedia lookup failed: {str(e)}"


async def tool_weather(city: str) -> str:
    """OpenWeatherMap weather."""
    if not settings.WEATHER_API_KEY:
        # Fallback mock for demo
        return f"Weather data unavailable (WEATHER_API_KEY not set). Mocked: {city} — 22°C, Partly cloudy."
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                "https://api.openweathermap.org/data/2.5/weather",
                params={"q": city, "appid": settings.WEATHER_API_KEY, "units": "metric"},
            )
            data = resp.json()
            if resp.status_code != 200:
                return f"Weather error: {data.get('message', 'Unknown error')}"
            weather = data["weather"][0]["description"]
            temp = data["main"]["temp"]
            feels = data["main"]["feels_like"]
            humidity = data["main"]["humidity"]
            wind = data["wind"]["speed"]
            return (
                f"**{city.title()} Weather**\n"
                f"- Condition: {weather.capitalize()}\n"
                f"- Temperature: {temp}°C (feels like {feels}°C)\n"
                f"- Humidity: {humidity}%\n"
                f"- Wind: {wind} m/s"
            )
    except Exception as e:
        logger.warning(f"[Tool:weather] failed: {e}")
        return f"Weather lookup failed: {str(e)}"


def tool_run_python(code: str) -> str:
    """Sandboxed Python execution (stdout capture, no file/network access)."""
    BANNED = ["import os", "import sys", "import subprocess", "open(", "__import__", "exec(", "eval("]
    for banned in BANNED:
        if banned in code:
            return f"Execution blocked: '{banned}' is not allowed."

    old_stdout = sys.stdout
    sys.stdout = buffer = io.StringIO()
    try:
        safe_globals = {
            "__builtins__": {
                "print": print, "range": range, "len": len, "sum": sum,
                "min": min, "max": max, "sorted": sorted, "enumerate": enumerate,
                "zip": zip, "map": map, "filter": filter, "list": list,
                "dict": dict, "set": set, "tuple": tuple, "str": str,
                "int": int, "float": float, "bool": bool, "abs": abs,
                "round": round, "type": type, "isinstance": isinstance,
            },
            "math": math,
        }
        exec(code, safe_globals)
        output = buffer.getvalue()
        return output if output else "Code executed successfully (no output)."
    except Exception as e:
        return f"Python error: {type(e).__name__}: {str(e)}"
    finally:
        sys.stdout = old_stdout


# ── Dispatcher ───────────────────────────────────────────────────────

async def execute_tool(name: str, args: dict) -> str:
    logger.info(f"[Tool] executing: {name} args={list(args.keys())}")
    if name == "web_search":
        return await tool_web_search(args["query"])
    elif name == "calculator":
        return tool_calculator(args["expression"])
    elif name == "wikipedia_search":
        return await tool_wikipedia(args["topic"])
    elif name == "get_weather":
        return await tool_weather(args["city"])
    elif name == "run_python":
        return tool_run_python(args["code"])
    else:
        return f"Unknown tool: {name}"
