from pydantic import BaseModel, Field


class AlgorithmMetrics(BaseModel):
    algorithm_id: str
    total: int = 0
    passed: int = 0
    failed: int = 0
    errors: int = 0


class SessionMetrics(BaseModel):
    session_id: int
    total: int = 0
    passed: int = 0
    failed: int = 0
    errors: int = 0
    ticket_count: int = 0
    pending_review: int = 0
    precision: float | None = None
    recall: float | None = None
    f1: float | None = None
    accuracy: float | None = None
    assured_precision: float | None = None
    assured_recall: float | None = None
    false_positive_rate: float | None = None
    false_negative_rate: float | None = None
    avg_confidence: float | None = None
    avg_processing_ms: float | None = None
    reviewed_sample_size: int = 0
    tickets_to_review: int = 0
    insufficient_data: bool = True
    per_algorithm: list[AlgorithmMetrics] = Field(default_factory=list)
