from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import Base, engine
from .manage import apply_env_rotation
from .routers import auth, labs, patients, reviews, system, workflows

settings = get_settings()

# Swagger is a development convenience. Production never serves the schema, even if a
# stray ENABLE_API_DOCS=true is set there: the control must not depend on a dashboard value.
_docs_enabled = settings.enable_api_docs and settings.environment != "production"
_docs_url = "/docs" if _docs_enabled else None
_openapi_url = "/openapi.json" if _docs_enabled else None

app = FastAPI(
    title=settings.app_name,
    version=settings.version,
    description="Agentic evidence preparation for CKD deterioration review. "
                "Not a diagnostic device.",
    docs_url=_docs_url,
    redoc_url=None,
    openapi_url=_openapi_url,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# The API only returns JSON (plus Swagger in development), so a strict policy is free.
_API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
_DOCS_CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
             "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data: "
             "https://fastapi.tiangolo.com; frame-ancestors 'none'")


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    if settings.security_headers:
        docs_request = request.url.path in {"/docs", "/openapi.json"}
        response.headers.setdefault("Content-Security-Policy",
                                    _DOCS_CSP if docs_request else _API_CSP)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault("Permissions-Policy",
                                    "geolocation=(), microphone=(), camera=()")
        response.headers.setdefault("Cross-Origin-Opener-Policy", "same-origin")
        if settings.cookie_secure:
            # Only honoured over HTTPS; cookie_secure is the production signal.
            response.headers.setdefault("Strict-Transport-Security",
                                        "max-age=31536000; includeSubDomains")
    return response


@app.on_event("startup")
def on_startup() -> None:
    # Alembic owns the schema. create_all stays for the SQLite demo only; running it
    # against Postgres would hide a migration that was never written.
    if settings.environment != "production":
        Base.metadata.create_all(bind=engine)
    else:
        apply_env_rotation()


for module in (auth, patients, labs, workflows, reviews, system):
    app.include_router(module.router)


@app.get("/")
def root():
    payload = {"app": settings.app_name, "version": settings.version, "health": "/api/health"}
    if _docs_enabled:
        payload["docs"] = "/docs"
    return payload
