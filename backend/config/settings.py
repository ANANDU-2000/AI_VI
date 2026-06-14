import os
from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "sqlite:///./aivi.db"
    uploads_dir: str = "./uploads"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    active_model: str = os.getenv("ACTIVE_MODEL", "openai")
    openai_model_name: str = os.getenv("OPENAI_MODEL_NAME", "gpt-4o")
    gemini_model_name: str = os.getenv("GEMINI_MODEL_NAME", "gemini-1.5-flash")
    local_model_path: str = os.getenv("LOCAL_MODEL_PATH", "./models/defect_detector.onnx")

    default_ssim_threshold: float = 0.85
    default_color_threshold: float = 0.90
    default_min_defect_area: int = 100
    default_confidence_threshold: float = 0.5

    class Config:
        env_file = ".env"


@lru_cache
def get_settings() -> Settings:
    return Settings()
