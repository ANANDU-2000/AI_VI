from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from algorithm_catalog import filter_catalog, list_catalog_entries
from database import get_db
from db_models import Detection, InspectionSession, Ticket
from engines.without_ai.algorithm_registry import ALGORITHM_REGISTRY
from engines.with_ai.algorithm_registry import AI_REGISTRY
from engines.combined.fusion import FUSION_STRATEGIES
from services import ticket_to_dict, resolve_ticket_context

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("")
def global_search(q: str = Query(..., min_length=1), db: Session = Depends(get_db)):
    ql = q.lower()
    results: list[dict] = []

    all_ids = list(ALGORITHM_REGISTRY.keys()) + list(AI_REGISTRY.keys()) + list(FUSION_STRATEGIES.keys())
    for entry in filter_catalog(list_catalog_entries(all_ids), search=q):
        results.append({"type": "algorithm", "id": entry["id"], "label": entry["name"], "path": f"/algorithms/{entry['id']}"})

    tickets = db.query(Ticket).limit(50).all()
    for t in tickets:
        det, _, cat = resolve_ticket_context(db, t)
        d = ticket_to_dict(t, det, None, cat)
        if ql in d.get("ticket_id", "").lower() or ql in d.get("defect_type", "").lower():
            results.append({"type": "ticket", "id": t.id, "label": d["ticket_id"], "path": f"/tickets?id={t.id}"})

    for s in db.query(InspectionSession).order_by(InspectionSession.id.desc()).limit(20).all():
        if ql in str(s.id) or (s.detected_category and ql in s.detected_category.lower()):
            results.append({"type": "session", "id": s.id, "label": f"Session #{s.id}", "path": f"/detection"})

    detections = db.query(Detection).order_by(Detection.id.desc()).limit(30).all()
    for d in detections:
        if ql in d.algorithm_id.lower() or ql in d.verdict.lower():
            results.append({"type": "detection", "id": d.id, "label": f"{d.algorithm_id} {d.verdict}", "path": "/detection"})

    return {"query": q, "results": results[:30]}
