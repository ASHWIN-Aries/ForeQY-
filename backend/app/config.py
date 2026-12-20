import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

load_dotenv(BASE_DIR / ".env")
load_dotenv(PROJECT_ROOT / ".env")


class Settings:
    APP_NAME: str = "ForeQY AI"
    APP_VERSION: str = "1.0.0"
    APP_SECRET: str = os.getenv("APP_SECRET", "foreqy-dev-secret-change-me")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24

    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{(BASE_DIR / 'foreqy.db').as_posix()}")

    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "").strip()
    GROQ_MODEL: str = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()

    CHROMA_PERSIST_DIR: Path = Path(os.getenv("CHROMA_PERSIST_DIR", str(PROJECT_ROOT / "chroma_db"))).resolve()
    UPLOAD_DIR: Path = Path(os.getenv("UPLOAD_DIR", str(PROJECT_ROOT / "uploads"))).resolve()
    DEMO_DATA_DIR: Path = Path(os.getenv("DEMO_DATA_DIR", str(PROJECT_ROOT / "demo_data"))).resolve()

    MAX_UPLOAD_SIZE_MB: int = 20
    ALLOWED_EXTENSIONS: set[str] = {".pdf", ".txt", ".docx"}

    @property
    def sqlite_path(self) -> Path:
        url = self.DATABASE_URL
        if url.startswith("sqlite:///"):
            raw = url.replace("sqlite:///", "", 1)
            p = Path(raw)
            if not p.is_absolute():
                p = (BASE_DIR / p).resolve()
            return p
        return (BASE_DIR / "foreqy.db").resolve()


settings = Settings()
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.CHROMA_PERSIST_DIR.mkdir(parents=True, exist_ok=True)
