"""Audit event logging."""

import json
from typing import Any

from sqlalchemy.orm import Session

from db_models import AuditEvent


def log_audit(
    db: Session,
    event_type: str,
    actor: str = "system",
    resource_type: str | None = None,
    resource_id: int | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    db.add(
        AuditEvent(
            event_type=event_type,
            actor=actor,
            resource_type=resource_type,
            resource_id=resource_id,
            details=json.dumps(details or {}),
        )
    )
