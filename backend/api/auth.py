from datetime import datetime, timedelta, timezone
from typing import List

import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from db.database import get_db
from db.models import User
from api.schemas import UserRegister, UserLogin, TokenResponse, UserInfo
from config import JWT_SECRET, JWT_ALGORITHM, JWT_EXPIRATION_HOURS
from api.deps import get_current_user

router = APIRouter()


# ── helpers ──────────────────────────────────────────────────────

def _hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def _verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


def _create_token(user_id: int, nsu_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "nsu_id": nsu_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


# ── routes ───────────────────────────────────────────────────────

@router.post("/register", response_model=TokenResponse)
def register(data: UserRegister, db: Session = Depends(get_db)):
    # Check NSU ID uniqueness
    if db.query(User).filter(User.nsu_id == data.nsu_id).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="NSU ID already registered",
        )

    # Check email uniqueness
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    # First user ever → admin; everyone else → user
    user_count = db.query(User).count()
    assigned_role = "admin" if user_count == 0 else "user"

    user = User(
        nsu_id=data.nsu_id,
        full_name=data.full_name,
        email=data.email,
        hashed_password=_hash_password(data.password),
        role=assigned_role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = _create_token(user.id, user.nsu_id, user.role)
    return TokenResponse(
        access_token=token,
        user_id=user.id,
        nsu_id=user.nsu_id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
    )


@router.post("/login", response_model=TokenResponse)
def login(data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.nsu_id == data.nsu_id).first()
    if not user or not _verify_password(data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    token = _create_token(user.id, user.nsu_id, user.role)
    return TokenResponse(
        access_token=token,
        user_id=user.id,
        nsu_id=user.nsu_id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
    )


# ── admin-only: user management ─────────────────────────────────

@router.get("/users", response_model=List[UserInfo])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return db.query(User).order_by(User.created_at).all()


@router.post("/promote")
def promote_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin only")

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.role == "admin":
        raise HTTPException(status_code=400, detail="User is already an admin")

    target.role = "admin"
    db.commit()
    return {"message": f"User '{target.full_name}' promoted to admin"}
