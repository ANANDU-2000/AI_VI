from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from db_models import Detection, InspectionSession, ProductCategory, Ticket
from models.ticket import BulkTicketUpdate, TicketResponse, TicketUpdate
from db_models import InspectionRun
from services import (
    append_audit_entry,
    compute_metrics,
    resolve_ticket_context,
    ticket_to_dict,
)
from validation_service import create_validation_label, human_label_from_status
from ws_manager import manager

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

VALID_STATUSES = ("open", "under_review", "reviewed", "approved", "rejected", "resolved", "escalated")


def _build_response(db: Session, ticket: Ticket) -> TicketResponse:
    detection, session, category = resolve_ticket_context(db, ticket)
    run = None
    if ticket.inspection_run_id:
        run = db.query(InspectionRun).filter(InspectionRun.id == ticket.inspection_run_id).first()
    elif detection and detection.inspection_run_id:
        run = db.query(InspectionRun).filter(InspectionRun.id == detection.inspection_run_id).first()
    return TicketResponse(**ticket_to_dict(ticket, detection, session, category, run))


async def _broadcast_metrics(db: Session, ticket: Ticket) -> None:
    detection = db.query(Detection).filter(Detection.id == ticket.detection_id).first()
    if detection:
        metrics = compute_metrics(db, detection.session_id)
        await manager.broadcast(
            detection.session_id,
            {"type": "metrics_update", "metrics": metrics.model_dump()},
        )


@router.get("", response_model=list[TicketResponse])
def list_tickets(
    status: str | None = None,
    severity: str | None = None,
    category_id: int | None = None,
    algorithm_id: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Ticket)
        .join(Detection, Ticket.detection_id == Detection.id)
        .join(InspectionSession, Detection.session_id == InspectionSession.id)
    )
    if status:
        query = query.filter(Ticket.status == status.lower())
    if severity:
        query = query.filter(Ticket.severity == severity.upper())
    if category_id:
        query = query.filter(InspectionSession.category_id == category_id)
    if algorithm_id:
        query = query.filter(Detection.algorithm_id == algorithm_id)
    if start_date:
        query = query.filter(Ticket.created_at >= datetime.fromisoformat(start_date))
    if end_date:
        query = query.filter(Ticket.created_at <= datetime.fromisoformat(end_date))
    offset = (page - 1) * limit
    tickets = query.order_by(Ticket.created_at.desc()).offset(offset).limit(limit).all()
    return [_build_response(db, t) for t in tickets]


@router.get("/{ticket_id}", response_model=TicketResponse)
def get_ticket(ticket_id: int, db: Session = Depends(get_db)):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return _build_response(db, ticket)


@router.patch("/{ticket_id}", response_model=TicketResponse)
async def update_ticket(ticket_id: int, payload: TicketUpdate, db: Session = Depends(get_db)):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    status = payload.status.lower()
    if status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid status")
    actor = payload.reviewed_by or "Inspector"
    append_audit_entry(ticket, f"Status changed to {status.upper()}", actor, payload.inspector_notes)
    if payload.action_taken:
        append_audit_entry(ticket, f"Action: {payload.action_taken}", actor)
    ticket.status = status
    ticket.inspector_notes = payload.inspector_notes
    ticket.action_taken = payload.action_taken
    ticket.reviewed_by = actor
    ticket.reviewed_at = datetime.utcnow()
    if payload.root_cause:
        ticket.root_cause = payload.root_cause
    if payload.owner_team:
        ticket.owner_team = payload.owner_team
    label = human_label_from_status(status, payload.action_taken)
    if label and ticket.inspection_run_id:
        run = db.query(InspectionRun).filter(InspectionRun.id == ticket.inspection_run_id).first()
        if run:
            create_validation_label(
                db,
                run,
                label,
                actor,
                defect_type=ticket.defect_type,
                root_cause=payload.root_cause or ticket.root_cause,
                owner_team=payload.owner_team or ticket.owner_team,
            )
    db.commit()
    db.refresh(ticket)
    await _broadcast_metrics(db, ticket)
    return _build_response(db, ticket)


@router.post("/bulk", response_model=list[TicketResponse])
async def bulk_update_tickets(payload: BulkTicketUpdate, db: Session = Depends(get_db)):
    status = payload.status.lower()
    if status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid status")
    actor = payload.reviewed_by or "Inspector"
    updated: list[TicketResponse] = []
    for tid in payload.ticket_ids:
        ticket = db.query(Ticket).filter(Ticket.id == tid).first()
        if not ticket:
            continue
        append_audit_entry(ticket, f"Bulk status changed to {status.upper()}", actor, payload.inspector_notes)
        ticket.status = status
        ticket.inspector_notes = payload.inspector_notes
        ticket.reviewed_by = actor
        ticket.reviewed_at = datetime.utcnow()
        updated.append(_build_response(db, ticket))
    db.commit()
    if updated:
        first = db.query(Ticket).filter(Ticket.id == payload.ticket_ids[0]).first()
        if first:
            await _broadcast_metrics(db, first)
    return updated
