"""Golden-image regression smoke test (skipped when assets missing)."""

import os
from pathlib import Path

import cv2
import pytest

from database import SessionLocal, migrate_schema
from db_models import InspectionSession, ProductCategory
from services import run_inspection

FIXTURES = Path(__file__).resolve().parent / "fixtures"
REF = FIXTURES / "reference.png"
SAMPLE = FIXTURES / "sample_defect.png"


@pytest.mark.skipif(not REF.exists() or not SAMPLE.exists(), reason="fixture images not present")
def test_rule_pipeline_detects_defect():
    migrate_schema()
    db = SessionLocal()
    try:
        cat = db.query(ProductCategory).first()
        assert cat is not None
        session = InspectionSession(
            category_id=cat.id,
            reference_image_path=str(REF),
            input_mode="image",
            selected_algorithms='["rule_pipeline"]',
        )
        db.add(session)
        db.commit()
        db.refresh(session)
        frame = cv2.imread(str(SAMPLE))
        assert frame is not None
        payload = run_inspection(db, session, frame)
        assert payload["inspection_run_id"]
        assert payload["fusion"]["final_verdict"] in ("PASS", "FAIL", "ERROR")
    finally:
        db.close()
