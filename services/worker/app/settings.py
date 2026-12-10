"""Worker settings."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    storage_root: Path = Path("/data/images")
    laravel_api_url: str = "http://laravel-rust-api:8000"
    max_image_pixels: int = 50_000_000


@lru_cache
def get_settings() -> Settings:
    return Settings()


def ensure_storage_layout(root: Path) -> None:
    for subdir in ("uploads", "processed", "thumbnails"):
        (root / subdir).mkdir(parents=True, exist_ok=True)