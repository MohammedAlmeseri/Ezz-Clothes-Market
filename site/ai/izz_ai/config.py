"""Settings read from the environment.

Locally the values come from site/.env.local (the same file the store
uses); on Vercel they come from the project's environment variables.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

# -----------------------------
# Load site/.env.local when it exists (no effect on Vercel)
# -----------------------------
# override=True: the project's own file wins over older machine-wide variables
# (for example a stale OPENAI_API_KEY set in Windows).
load_dotenv(Path(__file__).resolve().parents[2] / ".env.local", override=True)


@dataclass(frozen=True)
class Settings:
    """Everything the AI service needs, validated once at start-up."""

    supabase_url: str
    supabase_publishable_key: str
    supabase_secret_key: str
    openai_api_key: str
    chat_model: str
    embedding_model: str
    service_token: str

    @property
    def ai_enabled(self) -> bool:
        """True when an OpenAI key is configured."""
        return bool(self.openai_api_key)


def _env(name: str, default: str = "") -> str:
    """Read one variable, trimming stray spaces and line breaks from copy-paste."""
    return os.getenv(name, default).strip()


@lru_cache(maxsize=1)
def settings() -> Settings:
    """Return the settings, read from the environment on first use."""
    return Settings(
        supabase_url=_env("NEXT_PUBLIC_SUPABASE_URL"),
        supabase_publishable_key=_env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
        supabase_secret_key=_env("SUPABASE_SECRET_KEY"),
        openai_api_key=_env("OPENAI_API_KEY"),
        chat_model=_env("OPENAI_CHAT_MODEL", "gpt-6-luna"),
        embedding_model=_env("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small"),
        service_token=_env("AI_SERVICE_TOKEN"),
    )
