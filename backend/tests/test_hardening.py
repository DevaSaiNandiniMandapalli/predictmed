"""Security hardening: response headers, login throttling, docs exposure."""
import os
import subprocess
import sys
from pathlib import Path

from app.config import get_settings
from app.security import login_throttle

from tests.conftest import PASSWORD


def test_security_headers_on_api_responses(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["x-frame-options"] == "DENY"
    assert res.headers["referrer-policy"] == "no-referrer"
    assert "frame-ancestors 'none'" in res.headers["content-security-policy"]
    assert res.headers["permissions-policy"].startswith("geolocation=()")


def test_hsts_only_when_cookies_are_secure(client):
    # Local development is plain HTTP, so advertising HSTS would be wrong.
    assert "strict-transport-security" not in client.get("/api/health").headers


def test_swagger_is_available_in_development(client):
    assert get_settings().enable_api_docs is True
    assert client.get("/openapi.json").status_code == 200


def _docs_urls(environment: str) -> str:
    """Read docs_url/openapi_url of a fresh import, since they are fixed at import time."""
    env = {**os.environ, "ENVIRONMENT": environment,
           "DATABASE_URL": "sqlite:///./test_predictmed.db"}
    out = subprocess.run(
        [sys.executable, "-c", "from app.main import app; print(app.docs_url, app.openapi_url)"],
        env=env, capture_output=True, text=True, check=True,
        cwd=str(Path(__file__).resolve().parent.parent),
    )
    return out.stdout.strip()


def test_swagger_is_never_served_in_production():
    # The gate must not depend on ENABLE_API_DOCS being set correctly in the dashboard.
    assert _docs_urls("production") == "None None"
    assert _docs_urls("development") == "/docs /openapi.json"


def test_login_is_throttled_after_repeated_failures(client):
    email = "throttle-probe@predictmed.health"
    key = f"testclient|{email}"
    login_throttle.reset(key)
    limit = get_settings().login_max_failures

    for _ in range(limit):
        res = client.post("/api/auth/login", json={"email": email, "password": "WrongPassword#1"})
        assert res.status_code == 401, res.text

    locked = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert locked.status_code == 429
    assert int(locked.headers["retry-after"]) > 0

    # Another account from the same address is unaffected.
    other = client.post("/api/auth/login",
                        json={"email": "viewer@predictmed.health", "password": PASSWORD})
    assert other.status_code == 200

    login_throttle.reset(key)


def test_successful_login_clears_failure_counter(client):
    email = "reviewer@predictmed.health"
    key = f"testclient|{email}"
    login_throttle.reset(key)
    limit = get_settings().login_max_failures

    for _ in range(3):
        client.post("/api/auth/login", json={"email": email, "password": "WrongPassword#1"})
    ok = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert ok.status_code == 200

    # Without the reset the counter would already sit at 3, so this would lock out
    # at attempt 5 rather than attempt 8.
    for _ in range(limit - 1):
        res = client.post("/api/auth/login", json={"email": email, "password": "WrongPassword#1"})
        assert res.status_code == 401, res.text
    login_throttle.reset(key)
