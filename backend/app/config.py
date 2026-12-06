from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "PREDICTMED"
    version: str = "1.0.0"
    # Reported by /api/health; the deployment sets ENVIRONMENT=production.
    environment: str = "development"
    # SQLite by default so the demo runs anywhere; set DATABASE_URL to a Postgres
    # DSN (postgresql+psycopg://...) for the production-shaped deployment.
    database_url: str = "sqlite:///./predictmed.db"
    session_ttl_hours: int = 12
    cookie_secure: bool = False
    # Only these origins may call the API directly; the Next.js dev server proxies
    # /api, so in normal use requests are same-origin.
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    max_import_rows: int = 5000
    # Failed sign-ins allowed per (IP, email) before the pair is locked out.
    login_max_failures: int = 8
    login_lockout_seconds: int = 300
    # Swagger is convenient locally and is switched off in production.
    enable_api_docs: bool = True
    security_headers: bool = True

    @field_validator("database_url")
    @classmethod
    def _force_psycopg_driver(cls, value: str) -> str:
        # Managed platforms hand out "postgresql://" DSNs; this project ships psycopg 3,
        # not psycopg2, so point SQLAlchemy at the right driver.
        if value.startswith("postgresql://"):
            return value.replace("postgresql://", "postgresql+psycopg://", 1)
        if value.startswith("postgres://"):
            return value.replace("postgres://", "postgresql+psycopg://", 1)
        return value

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    return Settings()
