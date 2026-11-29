"""Account administration for PREDICTMED.

    python -m app.manage list-users
    python -m app.manage set-password --email admin@predictmed.health
    python -m app.manage create-user --email demo@example.org --name "Demo" --role analyst

Passwords are read from stdin (or piped input) so they never appear in shell
history or process arguments. Run it against the target database by pointing
DATABASE_URL at it, e.g. the external Render Postgres URL.
"""
import argparse
import getpass
import os
import secrets
import sys

from sqlalchemy import select

from .db import SessionLocal
from .models import SessionToken, User
from .security import hash_password

ROLES = ("admin", "reviewer", "analyst", "viewer")


def read_password() -> str:
    if sys.stdin.isatty():
        first = getpass.getpass("New password: ")
        if first != getpass.getpass("Repeat password: "):
            raise SystemExit("Passwords do not match")
    else:
        first = sys.stdin.readline().strip()
    if len(first) < 12:
        raise SystemExit("Password must be at least 12 characters")
    return first


def generate_password() -> str:
    return secrets.token_urlsafe(18)


def apply_env_rotation() -> None:
    """One-off rotation for hosts without a shell (Render free tier).

    Setting ROTATE_PASSWORD_EMAIL and ROTATE_PASSWORD_VALUE and redeploying rotates
    that account at startup; remove both variables afterwards.
    """
    email = os.getenv("ROTATE_PASSWORD_EMAIL", "").strip().lower()
    password = os.getenv("ROTATE_PASSWORD_VALUE", "")
    if not email or not password:
        return
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == email))
        if not user:
            print(f"ROTATE_PASSWORD_EMAIL: no account {email}")
            return
        user.password_hash = hash_password(password)
        for session in db.scalars(select(SessionToken).where(SessionToken.user_id == user.id)):
            db.delete(session)
        db.commit()
        print(f"Rotated password for {email} from ROTATE_PASSWORD_* — now unset those variables")
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.manage")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("list-users", help="List accounts and roles")

    set_pw = sub.add_parser("set-password", help="Rotate an account password")
    set_pw.add_argument("--email", required=True)
    set_pw.add_argument("--generate", action="store_true",
                        help="Generate a strong password and print it once")

    create = sub.add_parser("create-user", help="Create an account")
    create.add_argument("--email", required=True)
    create.add_argument("--name", required=True)
    create.add_argument("--role", required=True, choices=ROLES)
    create.add_argument("--generate", action="store_true")

    args = parser.parse_args()
    db = SessionLocal()
    try:
        if args.command == "list-users":
            for user in db.scalars(select(User).order_by(User.id)):
                state = "active" if user.is_active else "disabled"
                print(f"{user.id:>3}  {user.email:<34} {user.role:<9} {state}")
            return

        email = args.email.strip().lower()
        if args.command == "set-password":
            user = db.scalar(select(User).where(User.email == email))
            if not user:
                raise SystemExit(f"No account with email {email}")
            password = generate_password() if args.generate else read_password()
            user.password_hash = hash_password(password)
            # Every existing session for the account dies with the old password.
            for session in db.scalars(select(SessionToken).where(SessionToken.user_id == user.id)):
                db.delete(session)
            db.commit()
            print(f"Password rotated for {email}")
            if args.generate:
                print(f"New password (shown once): {password}")
            return

        if db.scalar(select(User).where(User.email == email)):
            raise SystemExit(f"Account {email} already exists")
        password = generate_password() if args.generate else read_password()
        user = User(email=email, full_name=args.name, role=args.role,
                    password_hash=hash_password(password))
        db.add(user)
        db.commit()
        print(f"Created {email} with role {args.role}")
        if args.generate:
            print(f"Password (shown once): {password}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
