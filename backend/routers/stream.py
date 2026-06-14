from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from database import SessionLocal
from db_models import Detection, InspectionSession, Ticket
from services import compute_metrics, decode_image_b64, detection_to_dict, resolve_ticket_context, run_inspection, ticket_to_dict
from ws_manager import manager

router = APIRouter(tags=["stream"])


@router.websocket("/ws/inspect/{session_id}")
async def inspect_stream(websocket: WebSocket, session_id: int):
    await manager.connect(session_id, websocket)
    db = SessionLocal()
    try:
        session = db.query(InspectionSession).filter(InspectionSession.id == session_id).first()
        if not session:
            await websocket.send_json({"type": "error", "message": "Session not found"})
            await websocket.close()
            return
        await websocket.send_json({"type": "connected", "session_id": session_id})
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")
            if msg_type == "frame":
                frame_b64 = data.get("image", "")
                frame = decode_image_b64(frame_b64)
                before_ids = {
                    d.id
                    for d in db.query(Detection)
                    .filter(Detection.session_id == session_id)
                    .all()
                }
                payload = run_inspection(db, session, frame)
                crop_box = payload.get("crop_box")
                cropped_image_path = payload.get("cropped_image_path")
                new_detections = [
                    d
                    for d in db.query(Detection)
                    .filter(Detection.session_id == session_id)
                    .order_by(Detection.id.desc())
                    .all()
                    if d.id not in before_ids
                ]
                for detection in reversed(new_detections):
                    await manager.broadcast(
                        session_id,
                        {
                            "type": "detection_event",
                            "detection": detection_to_dict(detection),
                            "crop_box": crop_box,
                            "cropped_image_path": cropped_image_path,
                        },
                    )
                    if detection.verdict == "FAIL":
                        ticket = db.query(Ticket).filter(Ticket.detection_id == detection.id).first()
                        if ticket:
                            detection, session, category = resolve_ticket_context(db, ticket)
                            await manager.broadcast(
                                session_id,
                                {
                                    "type": "ticket_created",
                                    "ticket": ticket_to_dict(ticket, detection, session, category),
                                },
                            )
                metrics = compute_metrics(db, session_id)
                await manager.broadcast(session_id, {"type": "metrics_update", "metrics": metrics.model_dump()})
            elif msg_type == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        manager.disconnect(session_id, websocket)
    except Exception as exc:
        try:
            await websocket.send_json({"type": "error", "message": str(exc)})
        except Exception:
            pass
        manager.disconnect(session_id, websocket)
    finally:
        db.close()
