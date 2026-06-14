from pydantic import BaseModel, Field


class AuditEntry(BaseModel):
    action: str
    actor: str
    timestamp: str
    notes: str | None = None


class DefectParams(BaseModel):
    defect_area_px: int = 0
    defect_location: str = "N/A"
    severity_score: float = 0.0
    tolerance_exceeded: bool = False
    dimension_error_mm: float | None = None


class TicketResponse(BaseModel):
    id: int
    ticket_id: str
    detection_id: int
    status: str
    severity: str
    defect_type: str
    inspector_notes: str | None
    action_taken: str | None
    reviewed_by: str | None
    created_at: str
    reviewed_at: str | None
    algorithm_id: str | None = None
    algorithm_used: str | None = None
    detection_mode: str | None = None
    confidence: float | None = None
    verdict: str | None = None
    product_id: str | None = None
    product_category: str | None = None
    session_id: int | None = None
    raw_image_path: str | None = None
    annotated_image_path: str | None = None
    diff_image_path: str | None = None
    heatmap_path: str | None = None
    defect_params: DefectParams = Field(default_factory=DefectParams)
    audit_trail: list[AuditEntry] = Field(default_factory=list)
    processing_time_ms: int | None = None
    root_cause: str | None = None
    owner_team: str | None = None
    inspection_run_id: int | None = None

    class Config:
        from_attributes = True


class TicketUpdate(BaseModel):
    status: str
    inspector_notes: str | None = None
    action_taken: str | None = None
    reviewed_by: str | None = None
    root_cause: str | None = None
    owner_team: str | None = None


class BulkTicketUpdate(BaseModel):
    ticket_ids: list[int]
    status: str
    inspector_notes: str | None = None
    reviewed_by: str | None = None
