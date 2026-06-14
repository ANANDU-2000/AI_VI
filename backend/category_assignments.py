import json
from typing import Any

from sqlalchemy.orm import Session

from category_recommendations import CATEGORY_RECOMMENDATIONS, DEFAULT_RECOMMENDATION
from services import get_settings_dict, update_setting

SETTING_KEY = "category_algorithm_assignments"


def _load_assignments(config: dict[str, Any]) -> dict[str, dict]:
    raw = config.get(SETTING_KEY, "{}")
    if isinstance(raw, str):
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            data = {}
    else:
        data = raw if isinstance(raw, dict) else {}
    return data


def get_category_assignment(db: Session, category_id: int) -> dict | None:
    config = get_settings_dict(db)
    assignments = _load_assignments(config)
    entry = assignments.get(str(category_id))
    return entry if isinstance(entry, dict) else None


def save_category_assignment(db: Session, category_id: int, payload: dict) -> dict:
    config = get_settings_dict(db)
    assignments = _load_assignments(config)
    assignments[str(category_id)] = {
        "primary": payload.get("primary", []),
        "secondary": payload.get("secondary", []),
        "with_ai": payload.get("with_ai", []),
        "notes": payload.get("notes", ""),
    }
    update_setting(db, SETTING_KEY, json.dumps(assignments))
    return assignments[str(category_id)]


def resolve_recommendations(db: Session | None, category_id: int, category_name: str) -> dict:
    if db:
        stored = get_category_assignment(db, category_id)
        if stored:
            return stored
    base = CATEGORY_RECOMMENDATIONS.get(category_name, DEFAULT_RECOMMENDATION)
    return {
        "primary": base["primary"],
        "secondary": base.get("secondary", []),
        "with_ai": base.get("with_ai", []),
        "notes": base.get("notes", ""),
    }
