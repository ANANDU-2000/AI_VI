"""User and role management API."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from db_models import User
from rbac import require_role

router = APIRouter(prefix="/api/users", tags=["users"])


class UserCreate(BaseModel):
    username: str
    display_name: str = ""
    role: str = "operator"


class UserUpdate(BaseModel):
    display_name: str | None = None
    role: str | None = None
    active: bool | None = None


@router.get("")
def list_users(db: Session = Depends(get_db), _role: str = Depends(require_role("admin"))):
    rows = db.query(User).order_by(User.username.asc()).all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "display_name": u.display_name,
            "role": u.role,
            "active": u.active,
            "created_at": u.created_at.isoformat(),
        }
        for u in rows
    ]


@router.post("")
def create_user(payload: UserCreate, db: Session = Depends(get_db), _role: str = Depends(require_role("admin"))):
    if payload.role not in ("admin", "operator", "viewer"):
        raise HTTPException(status_code=400, detail="Invalid role")
    if db.query(User).filter(User.username == payload.username).first():
        raise HTTPException(status_code=409, detail="Username exists")
    user = User(username=payload.username, display_name=payload.display_name or payload.username, role=payload.role)
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"id": user.id, "username": user.username, "role": user.role}


@router.patch("/{user_id}")
def update_user(user_id: int, payload: UserUpdate, db: Session = Depends(get_db), _role: str = Depends(require_role("admin"))):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.display_name is not None:
        user.display_name = payload.display_name
    if payload.role is not None:
        if payload.role not in ("admin", "operator", "viewer"):
            raise HTTPException(status_code=400, detail="Invalid role")
        user.role = payload.role
    if payload.active is not None:
        user.active = payload.active
    db.commit()
    return {"id": user.id, "username": user.username, "role": user.role, "active": user.active}
