from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from config.settings import get_settings

settings = get_settings()

_engine_kwargs: dict = {}
if settings.database_url.startswith("sqlite"):
    _engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(settings.database_url, **_engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def migrate_schema() -> None:
    """Add new ticket columns to existing SQLite databases."""
    if not settings.database_url.startswith("sqlite"):
        return
    migrations = [
        "ALTER TABLE tickets ADD COLUMN severity VARCHAR(10) DEFAULT 'MEDIUM'",
        "ALTER TABLE tickets ADD COLUMN defect_type VARCHAR(50) DEFAULT 'Other'",
        "ALTER TABLE tickets ADD COLUMN action_taken VARCHAR(30)",
        "ALTER TABLE tickets ADD COLUMN reviewed_by VARCHAR(100)",
        "ALTER TABLE tickets ADD COLUMN audit_trail TEXT DEFAULT '[]'",
        "ALTER TABLE product_categories ADD COLUMN defect_types TEXT",
        "ALTER TABLE inspection_sessions ADD COLUMN detected_category VARCHAR(100)",
        "ALTER TABLE detections ADD COLUMN inspection_run_id INTEGER",
        "ALTER TABLE tickets ADD COLUMN inspection_run_id INTEGER",
        "ALTER TABLE tickets ADD COLUMN root_cause VARCHAR(30)",
        "ALTER TABLE tickets ADD COLUMN owner_team VARCHAR(100)",
        "ALTER TABLE inspection_sessions ADD COLUMN cropped_reference_path VARCHAR(500)",
        "ALTER TABLE inspection_sessions ADD COLUMN reference_crop_box TEXT",
        "ALTER TABLE inspection_sessions ADD COLUMN golden_profile_json TEXT",
        "ALTER TABLE inspection_sessions ADD COLUMN golden_profile_status VARCHAR(20) DEFAULT 'none'",
        "ALTER TABLE inspection_sessions ADD COLUMN golden_profile_error TEXT",
        "ALTER TABLE inspection_sessions ADD COLUMN tolerance_config_json TEXT",
        "ALTER TABLE inspection_sessions ADD COLUMN category_checks_json TEXT",
        "ALTER TABLE inspection_sessions ADD COLUMN llm_text_profile_json TEXT",
        "ALTER TABLE inspection_runs ADD COLUMN aligned_image_path VARCHAR(500)",
    ]
    with engine.connect() as conn:
        for stmt in migrations:
            try:
                conn.execute(text(stmt))
                conn.commit()
            except Exception:
                pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
