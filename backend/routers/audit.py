"""Audit event log API."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import get_db
from db_models import AuditEvent
from rbac import require_role

router = APIRouter(prefix="/api/audit", tags=["audit"])


@router.get("")
def list_audit_events(
    limit: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
    _role: str = Depends(require_role("viewer")),
):
    rows = db.query(AuditEvent).order_by(AuditEvent.created_at.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "event_type": r.event_type,
            "resource_type": r.resource_type,
            "resource_id": r.resource_id,
            "actor": r.actor,
            "details": r.details,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
