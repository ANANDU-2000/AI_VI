import json
import os
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from category_assignments import resolve_recommendations, save_category_assignment
from database import get_db
from db_models import Detection, InspectionRun, InspectionSession, ProductCategory
from models.session import ProductCategoryResponse, SessionCreateResponse
from services import (
    compute_metrics,
    decode_image_b64,
    detection_to_dict,
    get_settings_dict,
    run_inspection,
    session_upload_dir,
)

router = APIRouter(prefix="/api", tags=["detection"])


@router.get("/categories", response_model=list[ProductCategoryResponse])
def list_categories(db: Session = Depends(get_db)):
    cats = db.query(ProductCategory).all()
    return [
        ProductCategoryResponse(
            id=c.id,
            name=c.name,
            description=c.description,
            defect_types=json.loads(c.defect_types) if c.defect_types else [],
        )
        for c in cats
    ]


from pydantic import BaseModel


class CategoryAlgorithmAssignment(BaseModel):
    primary: list[str]
    secondary: list[str] = []
    with_ai: list[str] = []
    notes: str = ""


@router.get("/categories/{category_id}/algorithm-recommendations")
def get_category_recommendations(category_id: int, db: Session = Depends(get_db)):
    category = db.query(ProductCategory).filter(ProductCategory.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    rec = resolve_recommendations(db, category_id, category.name)
    return {
        "category_id": category_id,
        "category_name": category.name,
        "primary": rec["primary"],
        "secondary": rec.get("secondary", []),
        "with_ai": rec.get("with_ai", []),
        "notes": rec.get("notes", ""),
    }


@router.put("/categories/{category_id}/algorithm-assignments")
def put_category_algorithm_assignments(
    category_id: int, payload: CategoryAlgorithmAssignment, db: Session = Depends(get_db)
):
    category = db.query(ProductCategory).filter(ProductCategory.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    saved = save_category_assignment(db, category_id, payload.model_dump())
    return {
        "category_id": category_id,
        "category_name": category.name,
        **saved,
    }


@router.post("/detect-category")
async def detect_product_category(image: UploadFile = File(...), db: Session = Depends(get_db)):
    """Use OpenAI Vision to identify the product category from a reference image."""
    config = get_settings_dict(db)
    api_key = str(config.get("openai_api_key") or "")
    if not api_key:
        raise HTTPException(status_code=400, detail="OpenAI API key not configured in Settings")

    content = await image.read()
    import cv2
    import numpy as np

    arr = np.frombuffer(content, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=400, detail="Invalid image")

    try:
        from category_detect import detect_category_from_image

        return detect_category_from_image(
            img,
            api_key,
            str(config.get("openai_model_name", "gpt-4o")),
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.post("/sessions", response_model=SessionCreateResponse)
async def create_session(
    reference_image: UploadFile = File(...),
    selected_algorithms: str = Form("rule_pipeline"),
    category_id: int | None = Form(None),
    input_mode: str | None = Form(None),
    detected_category: str | None = Form(None),
    db: Session = Depends(get_db),
):
    from session_utils import detect_input_type_from_mime, detect_category_heuristic
    import cv2
    import numpy as np

    category = None
    if category_id:
        category = db.query(ProductCategory).filter(ProductCategory.id == category_id).first()
    inferred_mode = input_mode or detect_input_type_from_mime(reference_image.content_type, reference_image.filename)
    content = await reference_image.read()
    arr = np.frombuffer(content, dtype=np.uint8)
    ref_frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    auto_category = detected_category or (detect_category_heuristic(ref_frame) if ref_frame is not None else "Others")
    if not category and category_id is None:
        category = db.query(ProductCategory).filter(ProductCategory.name == auto_category).first()
        if not category:
            category = db.query(ProductCategory).first()
    session = InspectionSession(
        category_id=category.id if category else None,
        detected_category=auto_category,
        input_mode=inferred_mode,
        selected_algorithms=selected_algorithms,
        reference_image_path="",
    )
    db.add(session)
    db.flush()
    upload_dir = session_upload_dir(session.id)
    ref_filename = f"reference_{uuid.uuid4().hex[:8]}.jpg"
    ref_path = os.path.join(upload_dir, ref_filename)
    with open(ref_path, "wb") as f:
        f.write(content)
    session.reference_image_path = ref_path

    if ref_frame is not None:
        from engines.analysis.auto_crop import auto_crop_product, crop_box_to_dict

        cropped_ref, crop_box = auto_crop_product(ref_frame)
        session.reference_crop_box = json.dumps(crop_box_to_dict(crop_box))
        session.cropped_reference_path = os.path.join(upload_dir, f"reference_cropped_{uuid.uuid4().hex[:8]}.jpg")
        import cv2

        cv2.imwrite(session.cropped_reference_path, cropped_ref)

    db.commit()
    db.refresh(session)
    return SessionCreateResponse(
        id=session.id,
        category_id=session.category_id or 0,
        category_name=category.name if category else (session.detected_category or "Auto-detected"),
        reference_image_path=session.reference_image_path,
        input_mode=session.input_mode,
        selected_algorithms=[a.strip() for a in session.selected_algorithms.split(",") if a.strip()],
        created_at=session.created_at.isoformat(),
    )


@router.patch("/sessions/{session_id}")
def patch_session(
    session_id: int,
    detected_category: str | None = None,
    input_mode: str | None = None,
    category_id: int | None = None,
    db: Session = Depends(get_db),
):
    session = db.query(InspectionSession).filter(InspectionSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if detected_category is not None:
        session.detected_category = detected_category
    if input_mode is not None:
        session.input_mode = input_mode
    if category_id is not None:
        session.category_id = category_id
    db.commit()
    db.refresh(session)
    category = db.query(ProductCategory).filter(ProductCategory.id == session.category_id).first() if session.category_id else None
    return {
        "id": session.id,
        "category_id": session.category_id,
        "category_name": category.name if category else (session.detected_category or ""),
        "detected_category": session.detected_category,
        "reference_image_path": session.reference_image_path,
        "input_mode": session.input_mode,
        "selected_algorithms": [a.strip() for a in session.selected_algorithms.split(",") if a.strip()],
        "created_at": session.created_at.isoformat(),
    }


@router.get("/sessions/{session_id}")
def get_session(session_id: int, db: Session = Depends(get_db)):
    session = db.query(InspectionSession).filter(InspectionSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    category = db.query(ProductCategory).filter(ProductCategory.id == session.category_id).first()
    return {
        "id": session.id,
        "category_id": session.category_id,
        "category_name": category.name if category else "",
        "reference_image_path": session.reference_image_path,
        "input_mode": session.input_mode,
        "selected_algorithms": [a.strip() for a in session.selected_algorithms.split(",") if a.strip()],
        "created_at": session.created_at.isoformat(),
    }


@router.post("/sessions/{session_id}/inspect")
async def inspect_image(
    session_id: int,
    image: UploadFile = File(None),
    image_b64: str = Form(None),
    db: Session = Depends(get_db),
):
    session = db.query(InspectionSession).filter(InspectionSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if image_b64:
        frame = decode_image_b64(image_b64)
    elif image:
        import numpy as np
        import cv2

        content = await image.read()
        arr = np.frombuffer(content, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    else:
        raise HTTPException(status_code=400, detail="No image provided")
    payload = run_inspection(db, session, frame)
    run_id = payload["inspection_run_id"]
    detections = (
        db.query(Detection)
        .filter(Detection.inspection_run_id == run_id)
        .order_by(Detection.id.asc())
        .all()
    )
    metrics = compute_metrics(db, session_id)
    run = db.query(InspectionRun).filter(InspectionRun.id == run_id).first()
    return {
        "inspection_run_id": run_id,
        "detections": [detection_to_dict(d) for d in detections],
        "fusion": payload["fusion"],
        "llm_explanation": payload.get("llm_explanation"),
        "diff_image_path": run.diff_image_path if run else None,
        "heatmap_path": run.heatmap_path if run else None,
        "crop_box": payload.get("crop_box"),
        "cropped_image_path": payload.get("cropped_image_path"),
        "results": [r.model_dump() for r in payload["results"]],
        "metrics": metrics.model_dump(),
    }


@router.get("/sessions/{session_id}/detections")
def list_detections(session_id: int, db: Session = Depends(get_db)):
    detections = (
        db.query(Detection)
        .filter(Detection.session_id == session_id)
        .order_by(Detection.created_at.desc())
        .all()
    )
    return [detection_to_dict(d) for d in detections]


@router.get("/sessions/{session_id}/metrics")
def get_metrics(session_id: int, db: Session = Depends(get_db)):
    return compute_metrics(db, session_id).model_dump()
