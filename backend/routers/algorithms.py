from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

import cv2
import numpy as np

from algorithm_catalog import filter_catalog, get_catalog_entry, list_catalog_entries
from algorithm_stats import compute_algorithm_stats, generate_suggestions
from category_recommendations import get_recommendations_for_category
from database import get_db
from db_models import InspectionSession, ProductCategory
from engines.without_ai.algorithm_registry import ALGORITHM_REGISTRY, get_algorithms_for_category, list_algorithms, run_algorithm
from models.session import AlgorithmInfo
from services import decode_image_b64, get_settings_dict, update_setting

router = APIRouter(prefix="/api/algorithms", tags=["algorithms"])


class AlgorithmSelection(BaseModel):
    algorithm_ids: list[str]


class AlgorithmOverridePayload(BaseModel):
    algorithm_id: str
    enabled: bool | None = None
    params: dict | None = None


class ComparePayload(BaseModel):
    algorithm_ids: list[str]
    session_id: int | None = None


from validation_service import MIN_SAMPLE_SIZE

MIN_MEASURED = MIN_SAMPLE_SIZE


def _attach_measured_stats(d: dict, st: dict) -> None:
    n = st.get("reviewed_count", 0)
    if st.get("precision") is not None and n >= MIN_MEASURED and not st.get("insufficient_data", True):
        d["measured_stats"] = st
        d["precision"] = st.get("precision")
        d["recall"] = st.get("recall")
    else:
        d["measured_stats"] = None


def _merge_catalog(algorithms: list[AlgorithmInfo], stats: dict) -> list[dict]:
    merged = []
    for algo in algorithms:
        d = algo.model_dump()
        cat = get_catalog_entry(algo.id)
        d["implementation_status"] = cat.get("implementation_status")
        d["family"] = cat.get("family")
        d["docs_url"] = cat.get("docs_url")
        d["limitations"] = cat.get("limitations", [])
        d["published_benchmark"] = cat.get("published_benchmark")
        st = stats.get(algo.id, {})
        _attach_measured_stats(d, st)
        merged.append(d)
    extra_ids = {e["id"] for e in merged}
    from engines.with_ai.algorithm_registry import AI_REGISTRY
    from engines.combined.fusion import FUSION_STRATEGIES

    all_catalog = list_catalog_entries(list(ALGORITHM_REGISTRY.keys()) + list(AI_REGISTRY.keys()) + list(FUSION_STRATEGIES.keys()))
    for entry in all_catalog:
        if entry["id"] not in extra_ids:
            merged.append(
                {
                    "id": entry["id"],
                    "name": entry["name"],
                    "mode": "without_ai" if entry["family"] == "rule_based" else entry["family"],
                    "description": entry.get("description", ""),
                    "enabled": False,
                    "available": entry["implementation_status"] == "live",
                    "implementation_status": entry["implementation_status"],
                    "family": entry["family"],
                    "docs_url": entry.get("docs_url"),
                    "published_benchmark": entry.get("published_benchmark"),
                    "limitations": entry.get("limitations", []),
                    "measured_stats": None,
                }
            )
    return merged


@router.get("")
def get_algorithms(
    mode: str | None = None,
    family: str | None = None,
    implementation_status: str | None = None,
    defect_type: str | None = None,
    search: str | None = None,
    gpu_required: bool | None = None,
    db: Session = Depends(get_db),
):
    config = get_settings_dict(db)
    stats = compute_algorithm_stats(db)
    algos = list_algorithms(mode=mode, config=config, stats=stats)
    merged = _merge_catalog(algos, stats)
    return filter_catalog(merged, family, implementation_status, defect_type, search, gpu_required)


@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    return compute_algorithm_stats(db)


@router.get("/suggestions")
def get_suggestions(db: Session = Depends(get_db)):
    config = get_settings_dict(db)
    return generate_suggestions(db, config)


@router.get("/for-category/{category_slug}")
def algorithms_for_category(category_slug: str):
    return {"category": category_slug, "algorithm_ids": get_algorithms_for_category(category_slug)}


@router.get("/detail/{algorithm_id}")
def get_algorithm_detail(algorithm_id: str, db: Session = Depends(get_db)):
    stats = compute_algorithm_stats(db)
    entry = get_catalog_entry(algorithm_id)
    st = stats.get(algorithm_id, {})
    if st.get("reviewed_count", 0) >= MIN_MEASURED and not st.get("insufficient_data", True):
        entry["measured_stats"] = st
    else:
        entry["measured_stats"] = None
    return entry


@router.get("/detail/{algorithm_id}/stats")
def get_algorithm_measured_stats(algorithm_id: str, db: Session = Depends(get_db)):
    stats = compute_algorithm_stats(db)
    st = stats.get(algorithm_id)
    if not st or st.get("reviewed_count", 0) < MIN_MEASURED or st.get("insufficient_data", True):
        return {"algorithm_id": algorithm_id, "insufficient_data": True, "measured_stats": None, "sample_size": st.get("reviewed_count", 0) if st else 0}
    return {"algorithm_id": algorithm_id, "insufficient_data": False, "measured_stats": st, "sample_size": st.get("reviewed_count")}


@router.put("/sessions/{session_id}")
def set_session_algorithms(session_id: int, payload: AlgorithmSelection, db: Session = Depends(get_db)):
    session = db.query(InspectionSession).filter(InspectionSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    session.selected_algorithms = ",".join(payload.algorithm_ids)
    db.commit()
    return {"session_id": session_id, "selected_algorithms": payload.algorithm_ids}


@router.patch("/overrides")
def update_algorithm_override(payload: AlgorithmOverridePayload, db: Session = Depends(get_db)):
    import json

    config = get_settings_dict(db)
    overrides = config.get("algorithm_overrides", {})
    if isinstance(overrides, str):
        try:
            overrides = json.loads(overrides)
        except json.JSONDecodeError:
            overrides = {}
    if not isinstance(overrides, dict):
        overrides = {}
    entry = overrides.get(payload.algorithm_id, {})
    if payload.enabled is not None:
        entry["enabled"] = payload.enabled
    if payload.params is not None:
        entry["params"] = payload.params
    overrides[payload.algorithm_id] = entry
    update_setting(db, "algorithm_overrides", json.dumps(overrides))
    return {"algorithm_id": payload.algorithm_id, "override": entry}


@router.post("/test")
async def test_algorithm(
    algorithm_id: str = Form(...),
    reference: UploadFile = File(...),
    sample: UploadFile = File(...),
    params_json: str = Form("{}"),
    db: Session = Depends(get_db),
):
    import json

    ref_bytes = await reference.read()
    sample_bytes = await sample.read()
    ref_arr = np.frombuffer(ref_bytes, dtype=np.uint8)
    sample_arr = np.frombuffer(sample_bytes, dtype=np.uint8)
    ref_img = cv2.imdecode(ref_arr, cv2.IMREAD_COLOR)
    sample_img = cv2.imdecode(sample_arr, cv2.IMREAD_COLOR)
    if ref_img is None or sample_img is None:
        raise HTTPException(status_code=400, detail="Invalid image files")
    config = get_settings_dict(db)
    try:
        extra = json.loads(params_json)
        config.update(extra)
    except json.JSONDecodeError:
        pass
    if algorithm_id not in ALGORITHM_REGISTRY:
        from engines.with_ai.algorithm_registry import AI_REGISTRY

        if algorithm_id not in AI_REGISTRY and not algorithm_id.startswith("combined_"):
            raise HTTPException(status_code=404, detail="Unknown algorithm")
    result = run_algorithm(algorithm_id, ref_img, sample_img, config)
    return result.model_dump()


@router.post("/compare")
async def compare_algorithms(
    algorithm_ids: str = Form(...),
    reference: UploadFile = File(...),
    sample: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    import json

    ids = json.loads(algorithm_ids)
    ref_bytes = await reference.read()
    sample_bytes = await sample.read()
    ref_img = cv2.imdecode(np.frombuffer(ref_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    sample_img = cv2.imdecode(np.frombuffer(sample_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if ref_img is None or sample_img is None:
        raise HTTPException(status_code=400, detail="Invalid image files")
    config = get_settings_dict(db)
    results = []
    for algo_id in ids:
        try:
            result = run_algorithm(algo_id, ref_img, sample_img, config)
            results.append(result.model_dump())
        except Exception as exc:
            results.append({"algorithm_id": algo_id, "verdict": "ERROR", "error_message": str(exc)})
    return {"results": results}
