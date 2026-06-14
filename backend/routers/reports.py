import csv
import io
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from database import get_db
from db_models import Detection, Ticket
from services import detection_to_dict, ticket_to_dict

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/summary")
def reports_summary(
    start_date: str | None = None,
    end_date: str | None = None,
    db: Session = Depends(get_db),
):
    detections_q = db.query(Detection)
    tickets_q = db.query(Ticket)
    if start_date:
        start = datetime.fromisoformat(start_date)
        detections_q = detections_q.filter(Detection.created_at >= start)
        tickets_q = tickets_q.filter(Ticket.created_at >= start)
    if end_date:
        end = datetime.fromisoformat(end_date)
        detections_q = detections_q.filter(Detection.created_at <= end)
        tickets_q = tickets_q.filter(Ticket.created_at <= end)
    detections = detections_q.all()
    tickets = tickets_q.all()
    per_algo: dict[str, dict] = {}
    for d in detections:
        if d.algorithm_id not in per_algo:
            per_algo[d.algorithm_id] = {"total": 0, "passed": 0, "failed": 0, "errors": 0}
        bucket = per_algo[d.algorithm_id]
        bucket["total"] += 1
        if d.verdict == "PASS":
            bucket["passed"] += 1
        elif d.verdict == "FAIL":
            bucket["failed"] += 1
        else:
            bucket["errors"] += 1
    return {
        "total_detections": len(detections),
        "total_tickets": len(tickets),
        "open_tickets": sum(1 for t in tickets if t.status == "open"),
        "approved_tickets": sum(1 for t in tickets if t.status == "approved"),
        "rejected_tickets": sum(1 for t in tickets if t.status == "rejected"),
        "per_algorithm": per_algo,
    }


@router.get("/detections")
def reports_detections(
    start_date: str | None = None,
    end_date: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(Detection)
    if start_date:
        q = q.filter(Detection.created_at >= datetime.fromisoformat(start_date))
    if end_date:
        q = q.filter(Detection.created_at <= datetime.fromisoformat(end_date))
    return [detection_to_dict(d) for d in q.order_by(Detection.created_at.desc()).all()]


@router.get("/export/csv")
def export_csv(
    start_date: str | None = None,
    end_date: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(Detection)
    if start_date:
        q = q.filter(Detection.created_at >= datetime.fromisoformat(start_date))
    if end_date:
        q = q.filter(Detection.created_at <= datetime.fromisoformat(end_date))
    detections = q.order_by(Detection.created_at.desc()).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["id", "session_id", "algorithm_id", "verdict", "confidence", "created_at"])
    for d in detections:
        writer.writerow([d.id, d.session_id, d.algorithm_id, d.verdict, d.confidence, d.created_at.isoformat()])
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=aivi_detections.csv"},
    )


@router.get("/export/validation/csv")
def export_validation_csv(db: Session = Depends(get_db)):
    from db_models import ValidationOutcome, ValidationLabel

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["inspection_run_id", "algorithm_id", "tp", "fp", "tn", "fn"])
    for row in db.query(ValidationOutcome).order_by(ValidationOutcome.id.asc()).all():
        writer.writerow([row.inspection_run_id, row.algorithm_id, row.tp, row.fp, row.tn, row.fn])
    writer.writerow([])
    writer.writerow(["label_run_id", "label", "root_cause", "owner_team", "reviewed_by"])
    for vl in db.query(ValidationLabel).order_by(ValidationLabel.id.asc()).all():
        writer.writerow([vl.inspection_run_id, vl.label, vl.root_cause, vl.owner_team, vl.reviewed_by])
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=aivi_validation.csv"},
    )


@router.get("/export/pdf")
def export_pdf_summary(db: Session = Depends(get_db)):
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas
    except ImportError:
        raise HTTPException(status_code=501, detail="Install reportlab for PDF export")

    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=letter)
    c.setFont("Helvetica", 12)
    c.drawString(72, 750, "AIVI Inspection Summary")
    detections = db.query(Detection).count()
    tickets = db.query(Ticket).count()
    c.drawString(72, 730, f"Total detections: {detections}")
    c.drawString(72, 715, f"Total tickets: {tickets}")
    c.save()
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=aivi_summary.pdf"},
    )


@router.get("/export/xlsx")
def export_xlsx(db: Session = Depends(get_db)):
    try:
        from openpyxl import Workbook
    except ImportError:
        raise HTTPException(status_code=501, detail="Install openpyxl for Excel export")

    from db_models import ValidationOutcome

    wb = Workbook()
    ws1 = wb.active
    ws1.title = "Detections"
    ws1.append(["id", "session_id", "algorithm_id", "verdict", "confidence", "created_at"])
    for d in db.query(Detection).order_by(Detection.id.desc()).limit(5000).all():
        ws1.append([d.id, d.session_id, d.algorithm_id, d.verdict, d.confidence, d.created_at.isoformat()])
    ws2 = wb.create_sheet("Validation")
    ws2.append(["inspection_run_id", "algorithm_id", "tp", "fp", "tn", "fn"])
    for row in db.query(ValidationOutcome).all():
        ws2.append([row.inspection_run_id, row.algorithm_id, row.tp, row.fp, row.tn, row.fn])
    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=aivi_report.xlsx"},
    )
