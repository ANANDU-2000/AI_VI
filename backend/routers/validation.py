from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from audit_service import log_audit
from database import get_db
from db_models import InspectionRun, Ticket
from validation_service import (
    ROOT_CAUSES,
    aggregate_validation_metrics,
    create_validation_label,
    inspection_run_to_dict,
)

router = APIRouter(prefix="/api/validation", tags=["validation"])


class ReviewRequest(BaseModel):
    inspection_run_id: int
    label: str = Field(..., pattern="^(defect|no_defect)$")
    reviewed_by: str = "Inspector"
    defect_type: str | None = None
    root_cause: str | None = None
    owner_team: str | None = None
    department: str | None = None
    shift: str | None = None
    inspector_notes: str | None = None


@router.post("/review")
def submit_review(payload: ReviewRequest, db: Session = Depends(get_db)):
    if payload.root_cause and payload.root_cause not in ROOT_CAUSES:
        raise HTTPException(status_code=400, detail=f"root_cause must be one of {ROOT_CAUSES}")
    run = db.query(InspectionRun).filter(InspectionRun.id == payload.inspection_run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Inspection run not found")
    vl = create_validation_label(
        db,
        run,
        payload.label,
        payload.reviewed_by,
        defect_type=payload.defect_type,
        root_cause=payload.root_cause,
        owner_team=payload.owner_team,
        department=payload.department,
        shift=payload.shift,
    )
    ticket = db.query(Ticket).filter(Ticket.inspection_run_id == run.id).first()
    if ticket:
        ticket.status = "approved" if payload.label == "defect" else "rejected"
        ticket.root_cause = payload.root_cause
        ticket.owner_team = payload.owner_team
        ticket.inspector_notes = payload.inspector_notes
        ticket.reviewed_by = payload.reviewed_by
    log_audit(
        db,
        "validation_review",
        payload.reviewed_by,
        "inspection_run",
        run.id,
        {"label": payload.label},
    )
    db.commit()
    return {
        "validation_label_id": vl.id,
        "inspection_run": inspection_run_to_dict(run),
        "metrics": aggregate_validation_metrics(db, run.session_id),
    }


@router.get("/metrics")
def validation_metrics(session_id: int | None = None, db: Session = Depends(get_db)):
    return aggregate_validation_metrics(db, session_id)


@router.get("/confusion-matrix")
def confusion_matrix(session_id: int | None = None, db: Session = Depends(get_db)):
    m = aggregate_validation_metrics(db, session_id)
    return {"matrix": {"tp": m["tp"], "fp": m["fp"], "tn": m["tn"], "fn": m["fn"]}, **m}


@router.get("/runs/{run_id}")
def get_inspection_run(run_id: int, db: Session = Depends(get_db)):
    run = db.query(InspectionRun).filter(InspectionRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return inspection_run_to_dict(run)
