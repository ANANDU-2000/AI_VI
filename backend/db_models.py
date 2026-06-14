from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class ProductCategory(Base):
    __tablename__ = "product_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    defect_types: Mapped[str | None] = mapped_column(Text, nullable=True)

    sessions: Mapped[list["InspectionSession"]] = relationship(back_populates="category")


class InspectionSession(Base):
    __tablename__ = "inspection_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    category_id: Mapped[int | None] = mapped_column(ForeignKey("product_categories.id"), nullable=True)
    detected_category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    reference_image_path: Mapped[str] = mapped_column(String(500), nullable=False)
    cropped_reference_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reference_crop_box: Mapped[str | None] = mapped_column(Text, nullable=True)
    golden_profile_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    golden_profile_status: Mapped[str] = mapped_column(String(20), default="none")
    golden_profile_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    tolerance_config_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    category_checks_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    llm_text_profile_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    input_mode: Mapped[str] = mapped_column(String(50), nullable=False, default="image")
    selected_algorithms: Mapped[str] = mapped_column(Text, default="rule_pipeline")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    category: Mapped["ProductCategory | None"] = relationship(back_populates="sessions")
    detections: Mapped[list["Detection"]] = relationship(back_populates="session")
    inspection_runs: Mapped[list["InspectionRun"]] = relationship(back_populates="session")


class InspectionRun(Base):
    __tablename__ = "inspection_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("inspection_sessions.id"), nullable=False)
    product_id: Mapped[str] = mapped_column(String(20), nullable=False)
    input_type: Mapped[str] = mapped_column(String(30), default="image")
    detected_category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    final_verdict: Mapped[str] = mapped_column(String(20), default="PASS")
    final_confidence: Mapped[float] = mapped_column(Float, default=0.0)
    fusion_strategy: Mapped[str] = mapped_column(String(30), default="hybrid")
    constituent_results: Mapped[str] = mapped_column(Text, default="[]")
    llm_explanation: Mapped[str] = mapped_column(Text, default="{}")
    raw_image_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    aligned_image_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reference_image_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    diff_image_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    heatmap_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    session: Mapped["InspectionSession"] = relationship(back_populates="inspection_runs")
    detections: Mapped[list["Detection"]] = relationship(back_populates="inspection_run")
    validation_labels: Mapped[list["ValidationLabel"]] = relationship(back_populates="inspection_run")
    validation_outcomes: Mapped[list["ValidationOutcome"]] = relationship(back_populates="inspection_run")


class Detection(Base):
    __tablename__ = "detections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("inspection_sessions.id"), nullable=False)
    inspection_run_id: Mapped[int | None] = mapped_column(ForeignKey("inspection_runs.id"), nullable=True)
    algorithm_id: Mapped[str] = mapped_column(String(100), nullable=False)
    verdict: Mapped[str] = mapped_column(String(20), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.0)
    parameters: Mapped[str] = mapped_column(Text, default="{}")
    raw_image_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    annotated_image_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    bounding_boxes: Mapped[str] = mapped_column(Text, default="[]")
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    session: Mapped["InspectionSession"] = relationship(back_populates="detections")
    inspection_run: Mapped["InspectionRun | None"] = relationship(back_populates="detections")
    ticket: Mapped["Ticket | None"] = relationship(back_populates="detection", uselist=False)


class ValidationLabel(Base):
    __tablename__ = "validation_labels"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    inspection_run_id: Mapped[int] = mapped_column(ForeignKey("inspection_runs.id"), nullable=False)
    label: Mapped[str] = mapped_column(String(20), nullable=False)
    defect_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    root_cause: Mapped[str | None] = mapped_column(String(30), nullable=True)
    owner_team: Mapped[str | None] = mapped_column(String(100), nullable=True)
    department: Mapped[str | None] = mapped_column(String(100), nullable=True)
    shift: Mapped[str | None] = mapped_column(String(50), nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(100), nullable=True)
    review_status: Mapped[str] = mapped_column(String(20), default="approved")
    algorithm_verdict_at_review: Mapped[str | None] = mapped_column(String(20), nullable=True)
    final_verdict_at_review: Mapped[str | None] = mapped_column(String(20), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    inspection_run: Mapped["InspectionRun"] = relationship(back_populates="validation_labels")


class ValidationOutcome(Base):
    __tablename__ = "validation_outcomes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    inspection_run_id: Mapped[int] = mapped_column(ForeignKey("inspection_runs.id"), nullable=False)
    algorithm_id: Mapped[str] = mapped_column(String(100), nullable=False)
    tp: Mapped[int] = mapped_column(Integer, default=0)
    fp: Mapped[int] = mapped_column(Integer, default=0)
    tn: Mapped[int] = mapped_column(Integer, default=0)
    fn: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    inspection_run: Mapped["InspectionRun"] = relationship(back_populates="validation_outcomes")


class Ticket(Base):
    __tablename__ = "tickets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    detection_id: Mapped[int] = mapped_column(ForeignKey("detections.id"), unique=True, nullable=False)
    inspection_run_id: Mapped[int | None] = mapped_column(ForeignKey("inspection_runs.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="open")
    root_cause: Mapped[str | None] = mapped_column(String(30), nullable=True)
    owner_team: Mapped[str | None] = mapped_column(String(100), nullable=True)
    severity: Mapped[str] = mapped_column(String(10), default="MEDIUM")
    defect_type: Mapped[str] = mapped_column(String(50), default="Other")
    inspector_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    action_taken: Mapped[str | None] = mapped_column(String(30), nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(100), nullable=True)
    audit_trail: Mapped[str] = mapped_column(Text, default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    detection: Mapped["Detection"] = relationship(back_populates="ticket")


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    event_type: Mapped[str] = mapped_column(String(50), nullable=False)
    actor: Mapped[str] = mapped_column(String(100), default="system")
    resource_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    resource_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    details: Mapped[str] = mapped_column(Text, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class Setting(Base):
    __tablename__ = "settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    key: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    value: Mapped[str] = mapped_column(Text, nullable=False)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(100), default="")
    role: Mapped[str] = mapped_column(String(20), default="operator")
    active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
