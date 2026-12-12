import os
from pathlib import Path
from dotenv import load_dotenv

# Load backend/.env first if present, else root .env
BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BASE_DIR.parent

if (BASE_DIR / ".env").exists():
    load_dotenv(BASE_DIR / ".env")
elif (ROOT_DIR / ".env").exists():
    load_dotenv(ROOT_DIR / ".env")
else:
    load_dotenv()


class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./scamkavach.db")
    _gemini_key: str = os.getenv("GEMINI_API_KEY", "").strip()
    _gemini_model: str = os.getenv("GEMINI_MODEL", "").strip()

    OPENAI_API_KEY: str = (os.getenv("OPENAI_API_KEY", "").strip() or _gemini_key)
    OPENAI_BASE_URL: str = (
        os.getenv("OPENAI_BASE_URL", "").strip()
        or (
            "https://generativelanguage.googleapis.com/v1beta/openai/"
            if (_gemini_key or _gemini_model or "gemini" in os.getenv("OPENAI_MODEL", "").lower())
            else "https://api.openai.com/v1"
        )
    )
    OPENAI_MODEL: str = (os.getenv("OPENAI_MODEL", "").strip() or _gemini_model or "gpt-4o-mini")

    COMMUNITY_CONFIRM_THRESHOLD: int = int(os.getenv("COMMUNITY_CONFIRM_THRESHOLD", "2"))
    MAX_DAILY_REPORTS: int = int(os.getenv("MAX_DAILY_REPORTS", "5"))
    DEMO_MODE: bool = os.getenv("DEMO_MODE", "false").strip().lower() in ("1", "true", "yes")

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    UPLOAD_DIR: Path = BASE_DIR / "uploads"

    @property
    def ai_enabled(self) -> bool:
        if self.DEMO_MODE:
            return False
        return bool(self.OPENAI_API_KEY) and not self.OPENAI_API_KEY.startswith("your_")


settings = Settings()
