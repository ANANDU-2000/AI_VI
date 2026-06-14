from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from config.settings import get_settings
from database import get_db
from services import get_settings_dict, update_setting

router = APIRouter(prefix="/api/admin", tags=["admin"])


class SettingsUpdate(BaseModel):
    openai_api_key: str | None = None
    gemini_api_key: str | None = None
    active_model: str | None = None
    openai_model_name: str | None = None
    gemini_model_name: str | None = None
    local_model_path: str | None = None
    ssim_threshold: float | None = None
    color_threshold: float | None = None
    min_defect_area: int | None = None
    confidence_threshold: float | None = None
    default_algorithms: str | None = None


def _mask_key(val: str) -> str:
    return val[:4] + "..." + val[-4:] if len(val) > 8 else "***"


def _openai_configured(config: dict) -> bool:
    key = config.get("openai_api_key") or get_settings().openai_api_key
    return bool(key and str(key).startswith("sk-"))


@router.get("/settings")
def get_admin_settings(db: Session = Depends(get_db)):
    config = get_settings_dict(db)
    masked = dict(config)
    for key in ("openai_api_key", "gemini_api_key"):
        if masked.get(key):
            masked[key] = _mask_key(str(masked[key]))
    masked["openai_configured"] = _openai_configured(config)
    masked["gemini_configured"] = bool(config.get("gemini_api_key"))
    return masked


@router.post("/test-openai")
def test_openai_connection(db: Session = Depends(get_db)):
    config = get_settings_dict(db)
    api_key = config.get("openai_api_key") or get_settings().openai_api_key
    if not api_key:
        raise HTTPException(status_code=400, detail="OpenAI API key not configured")
    try:
        from openai import OpenAI

        client = OpenAI(api_key=api_key)
        client.models.list()
        return {"status": "connected", "message": "OpenAI API reachable"}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.put("/settings")
def update_admin_settings(payload: SettingsUpdate, db: Session = Depends(get_db)):
    fields = payload.model_dump(exclude_none=True)
    for key, value in fields.items():
        update_setting(db, key, str(value))
    return get_admin_settings(db)
