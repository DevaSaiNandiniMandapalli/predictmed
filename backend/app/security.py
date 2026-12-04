import hashlib
import hmac
import json
import secrets
import threading
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .models import AuditLog, SessionToken, User

SESSION_COOKIE = "pm_session"
CSRF_COOKIE = "pm_csrf"
CSRF_HEADER = "X-CSRF-Token"

_hasher = PasswordHasher(time_cost=2, memory_cost=65536, parallelism=2)


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False
    except Exception:
        return False


def _token_hash(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


class LoginThrottle:
    """Failed-sign-in counter per (client IP, email).

    In-process and therefore per worker: it stops password guessing against one
    account from one address, which is what a single free-tier instance needs.
    A multi-instance deployment would move the same counters to Redis.
    """

    def __init__(self) -> None:
        self._failures: dict[str, tuple[int, datetime]] = {}
        self._lock = threading.Lock()

    def _prune(self, now: datetime) -> None:
        window = get_settings().login_lockout_seconds
        for key, (_, first) in list(self._failures.items()):
            if (now - first).total_seconds() > window:
                del self._failures[key]

    def retry_after(self, key: str) -> int:
        settings = get_settings()
        now = datetime.now(timezone.utc)
        with self._lock:
            self._prune(now)
            entry = self._failures.get(key)
            if not entry:
                return 0
            count, first = entry
            if count < settings.login_max_failures:
                return 0
            return max(1, settings.login_lockout_seconds - int((now - first).total_seconds()))

    def record_failure(self, key: str) -> None:
        now = datetime.now(timezone.utc)
        with self._lock:
            self._prune(now)
            count, first = self._failures.get(key, (0, now))
            self._failures[key] = (count + 1, first)

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)


login_throttle = LoginThrottle()


def login_key(request: Request, email: str) -> str:
    client = request.client.host if request.client else "unknown"
    return f"{client}|{email.strip().lower()}"


def create_session(db: Session, user: User, response: Response) -> SessionToken:
    settings = get_settings()
    raw = secrets.token_urlsafe(48)
    session = SessionToken(
        user_id=user.id,
        token_hash=_token_hash(raw),
        csrf_token=secrets.token_urlsafe(32),
        expires_at=datetime.now(timezone.utc) + timedelta(hours=settings.session_ttl_hours),
    )
    db.add(session)
    db.commit()
    response.set_cookie(
        SESSION_COOKIE, raw,
        httponly=True, samesite="lax", secure=settings.cookie_secure,
        max_age=settings.session_ttl_hours * 3600, path="/",
    )
    response.set_cookie(
        CSRF_COOKIE, session.csrf_token,
        httponly=False, samesite="lax", secure=settings.cookie_secure,
        max_age=settings.session_ttl_hours * 3600, path="/",
    )
    return session


def destroy_session(db: Session, request: Request, response: Response) -> None:
    raw = request.cookies.get(SESSION_COOKIE)
    if raw:
        session = db.scalar(select(SessionToken).where(SessionToken.token_hash == _token_hash(raw)))
        if session:
            db.delete(session)
            db.commit()
    response.delete_cookie(SESSION_COOKIE, path="/")
    response.delete_cookie(CSRF_COOKIE, path="/")


def get_session(request: Request, db: Session = Depends(get_db)) -> SessionToken:
    raw = request.cookies.get(SESSION_COOKIE)
    if not raw:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    session = db.scalar(select(SessionToken).where(SessionToken.token_hash == _token_hash(raw)))
    if not session:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired")
    expires = session.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        db.delete(session)
        db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired")
    return session


def get_current_user(session: SessionToken = Depends(get_session), db: Session = Depends(get_db)) -> User:
    user = db.get(User, session.user_id)
    if not user or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Account inactive")
    return user


def csrf_protect(request: Request, session: SessionToken = Depends(get_session)) -> None:
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    supplied = request.headers.get(CSRF_HEADER, "")
    if not supplied or not hmac.compare_digest(supplied, session.csrf_token):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Invalid or missing CSRF token")


def require_roles(*roles: str):
    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Insufficient permissions")
        return user
    return dependency


# Role matrix used by the API and mirrored (read-only) in the UI.
def can_write_labs(user: User) -> bool:
    return user.role in {"admin", "analyst"}


def can_run_workflows(user: User) -> bool:
    return user.role in {"admin", "analyst"}


def can_review(user: User) -> bool:
    return user.role in {"admin", "reviewer"}


def audit(db: Session, request: Request | None, actor: User | None, action: str,
          entity_type: str, entity_id: int | str | None = None, detail: dict | None = None) -> None:
    db.add(AuditLog(
        actor_id=actor.id if actor else None,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        detail_json=json.dumps(detail) if detail else None,
        ip_address=request.client.host if request and request.client else None,
    ))
    db.commit()  # audit entries are written even if the caller later fails
