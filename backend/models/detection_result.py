from typing import Any, Literal

from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x: int
    y: int
    w: int
    h: int
    label: str = ""
    color: Literal["green", "red"] = "red"


class DetectionResult(BaseModel):
    algorithm_id: str
    algorithm_name: str
    mode: Literal["without_ai", "with_ai"] = "without_ai"
    verdict: Literal["PASS", "FAIL", "ERROR"]
    confidence: float = Field(ge=0.0, le=1.0)
    bounding_boxes: list[BoundingBox] = Field(default_factory=list)
    annotated_image_b64: str = ""
    parameters: dict[str, Any] = Field(default_factory=dict)
    error_message: str | None = None


class DetectionResponse(BaseModel):
    id: int
    session_id: int
    algorithm_id: str
    verdict: str
    confidence: float
    parameters: dict[str, Any]
    raw_image_path: str | None
    annotated_image_path: str | None
    bounding_boxes: list[BoundingBox]
    error_message: str | None
    created_at: str

    class Config:
        from_attributes = True
