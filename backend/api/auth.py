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

    # First user ever → admin + central admin; everyone else → user
    user_count = db.query(User).count()
    is_first_user = user_count == 0
    assigned_role = "admin" if is_first_user else "user"

    user = User(
        nsu_id=data.nsu_id,
        full_name=data.full_name,
        email=data.email,
        hashed_password=_hash_password(data.password),
        role=assigned_role,
        is_owner=is_first_user,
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
        is_central_admin=user.is_owner,
        is_owner=user.is_owner,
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
        is_central_admin=user.is_owner,
        is_owner=user.is_owner,
    )


# ── admin-only: user management ─────────────────────────────────

@router.get("/users", response_model=List[UserInfo])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    users = db.query(User).order_by(User.created_at).all()
    return [
        UserInfo(
            id=user.id,
            nsu_id=user.nsu_id,
            full_name=user.full_name,
            email=user.email,
            role=user.role,
            is_central_admin=user.is_owner,
            is_owner=user.is_owner,
            created_at=user.created_at,
        )
        for user in users
    ]


@router.get("/me", response_model=UserInfo)
def me(current_user: User = Depends(get_current_user)):
    return UserInfo(
        id=current_user.id,
        nsu_id=current_user.nsu_id,
        full_name=current_user.full_name,
        email=current_user.email,
        role=current_user.role,
        is_central_admin=current_user.is_owner,
        is_owner=current_user.is_owner,
        created_at=current_user.created_at,
    )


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


@router.post("/demote")
def demote_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.is_owner:
        raise HTTPException(status_code=403, detail="Only the central admin can demote admins")

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.is_owner:
        raise HTTPException(status_code=400, detail="Cannot demote the central admin")
    if target.role != "admin":
        raise HTTPException(status_code=400, detail="User is not an admin")

    target.role = "user"
    db.commit()
    return {"message": f"Admin '{target.full_name}' demoted to user"}
