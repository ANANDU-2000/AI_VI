from pydantic import BaseModel


class ProductCategoryResponse(BaseModel):
    id: int
    name: str
    description: str | None
    defect_types: list[str] = []

    class Config:
        from_attributes = True


class SessionCreateResponse(BaseModel):
    id: int
    category_id: int
    category_name: str
    reference_image_path: str
    input_mode: str
    selected_algorithms: list[str]
    created_at: str

    class Config:
        from_attributes = True


class AlgorithmInfo(BaseModel):
    id: str
    name: str
    mode: str
    description: str
    enabled: bool = True
    available: bool = True
    detection_type: str | None = None
    best_for: list[str] = []
    detects: list[str] = []
    requires_reference: bool = True
    default_params: dict = {}
    avg_ms: float | None = None
    fail_rate: float | None = None
    false_positive_rate: float | None = None
    precision: float | None = None
    recall: float | None = None
    license: str | None = None
    requires_gpu: bool | None = None
    ram_mb: int | None = None
    speed_ms: str | None = None
    precision_range: list[float] | None = None
    recall_range: list[float] | None = None
    map_50: list[float] | None = None
    note: str | None = None
    weights_source: str | None = None
    training_dataset: str | None = None
    known_bias: str | None = None
    mitigation: str | None = None
    pipeline_stage: str | None = None
    implementation_status: str | None = None
    family: str | None = None
    docs_url: str | None = None
    paper_url: str | None = None
    github_url: str | None = None
    published_benchmark: dict | None = None
    measured_stats: dict | None = None
    limitations: list[str] = []
    pros: list[str] = []
    cons: list[str] = []
