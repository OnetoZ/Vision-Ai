"""Shared Gemini AI client with automatic model fallback and clean JSON extraction."""
import json
import logging
import re
from typing import Any, Optional

import google.generativeai as genai
from config import get_settings

logger = logging.getLogger(__name__)

# Ordered by fast availability & working free/standard quota
PREFERRED_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.7-flash",
    "gemini-3.8-flash",
    "gemini-flash-latest",
    "gemini-3.6-flash",
    "gemma-4-31b-it",
]


def _extract_json_block(text: str) -> Any:
    """Extract JSON object or array from raw model response text."""
    cleaned = text.strip()
    # Strip markdown fences if present
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned, re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        # Try finding outermost array or object
        arr_start = cleaned.find("[")
        obj_start = cleaned.find("{")
        if arr_start != -1 and (obj_start == -1 or arr_start < obj_start):
            end = cleaned.rfind("]")
            if end != -1:
                return json.loads(cleaned[arr_start : end + 1])
        if obj_start != -1:
            end = cleaned.rfind("}")
            if end != -1:
                return json.loads(cleaned[obj_start : end + 1])
        raise


def generate_json_with_gemini(prompt: str, timeout: int = 45) -> tuple[Any, str]:
    """
    Call Gemini with automatic model fallback and parse JSON output.
    Returns (parsed_json, model_used). Raises RuntimeError if all models fail.
    """
    settings = get_settings()
    if not settings.GOOGLE_API_KEY:
        raise RuntimeError("GOOGLE_API_KEY is not configured in backend/.env")

    genai.configure(api_key=settings.GOOGLE_API_KEY)
    last_error: Optional[Exception] = None

    for model_name in PREFERRED_MODELS:
        try:
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(
                prompt,
                request_options={"retry": None, "timeout": timeout},
            )
            raw_text = (response.text or "").strip()
            if not raw_text:
                continue
            parsed = _extract_json_block(raw_text)
            return parsed, model_name
        except Exception as exc:
            last_error = exc
            logger.warning(f"Gemini model {model_name} failed: {exc}")
            continue

    raise RuntimeError(f"All Gemini models failed. Last error: {last_error}")
