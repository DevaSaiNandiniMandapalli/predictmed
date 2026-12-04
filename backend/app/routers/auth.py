from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..schemas import LoginRequest, UserCreate
from ..security import (
    audit, create_session, csrf_protect, destroy_session, get_current_user, get_session,
    hash_password, login_key, login_throttle, require_roles, verify_password,
)
from ..serializers import user_public

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login")
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    key = login_key(request, payload.email)
    retry_after = login_throttle.retry_after(key)
    if retry_after:
        audit(db, request, None, "login.throttled", "user", None, {"email": payload.email})
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many failed sign-in attempts. Try again later.",
            headers={"Retry-After": str(retry_after)},
        )
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        login_throttle.record_failure(key)
        audit(db, request, None, "login.failed", "user", None, {"email": payload.email})
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account is disabled")
    login_throttle.reset(key)
    session = create_session(db, user, response)
    audit(db, request, user, "login.success", "user", user.id)
    return {"user": user_public(user), "csrf_token": session.csrf_token}


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db),
           user: User = Depends(get_current_user), _: None = Depends(csrf_protect)):
    destroy_session(db, request, response)
    audit(db, request, user, "logout", "user", user.id)
    return {"ok": True}


@router.get("/me")
def me(user: User = Depends(get_current_user), session=Depends(get_session)):
    return {"user": user_public(user), "csrf_token": session.csrf_token}


@router.get("/permissions")
def permissions(user: User = Depends(get_current_user)):
    return {
        "role": user.role,
        "can_manage_patients": user.role in {"admin", "analyst"},
        "can_import_labs": user.role in {"admin", "analyst"},
        "can_run_workflows": user.role in {"admin", "analyst"},
        "can_review": user.role in {"admin", "reviewer"},
        "can_view_audit": user.role == "admin",
        "can_manage_users": user.role == "admin",
    }


@router.post("/users", status_code=201)
def create_user(payload: UserCreate, request: Request, db: Session = Depends(get_db),
                admin: User = Depends(require_roles("admin")), _: None = Depends(csrf_protect)):
    email = payload.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "A user with this email already exists")
    user = User(email=email, full_name=payload.full_name, role=payload.role,
                password_hash=hash_password(payload.password))
    db.add(user)
    db.commit()
    audit(db, request, admin, "user.created", "user", user.id, {"role": user.role})
    return user_public(user)
