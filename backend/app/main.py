from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import Base, engine
from .routers import auth, labs, patients, reviews, system, workflows

settings = get_settings()

app = FastAPI(title=settings.app_name, version=settings.version,
              description="Agentic evidence preparation for CKD deterioration review. "
                          "Not a diagnostic device.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    # Schema is owned by Alembic; create_all keeps a fresh local demo runnable.
    Base.metadata.create_all(bind=engine)


for module in (auth, patients, labs, workflows, reviews, system):
    app.include_router(module.router)


@app.get("/")
def root():
    return {"app": settings.app_name, "version": settings.version, "docs": "/docs",
            "health": "/api/health"}
