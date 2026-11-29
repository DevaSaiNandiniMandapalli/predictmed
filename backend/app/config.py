from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "PREDICTMED"
    version: str = "1.0.0"
    # SQLite by default so the demo runs anywhere; set DATABASE_URL to a Postgres
    # DSN (postgresql+psycopg://...) for the production-shaped deployment.
    database_url: str = "sqlite:///./predictmed.db"
    session_ttl_hours: int = 12
    cookie_secure: bool = False
    # Only these origins may call the API directly; the Next.js dev server proxies
    # /api, so in normal use requests are same-origin.
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    max_import_rows: int = 5000

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    return Settings()
