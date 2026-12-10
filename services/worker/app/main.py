"""Image worker API."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from app.image_service import process_operation, read_metadata
from app.mcp_tools import mcp
from app.settings import ensure_storage_layout, get_settings

mcp_asgi = mcp.streamable_http_app(streamable_http_path="/")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    ensure_storage_layout(settings.storage_root)
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="PixelPlay Image Worker", lifespan=lifespan)


class ProcessBody(BaseModel):
    operation: str
    job_id: str | None = None
    image_id: str | None = None
    image_path: str | None = None
    source_path: str | None = None
    params: dict[str, Any] = Field(default_factory=dict)
    parameters: dict[str, Any] = Field(default_factory=dict)


class MetadataBody(BaseModel):
    image_path: str | None = None
    source_path: str | None = None
    image_id: str | None = None


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "pixelplay-image-worker"}


@app.post("/internal/process-image")
def internal_process_image(body: ProcessBody) -> dict[str, Any]:
    path = body.image_path or body.source_path
    params = body.params or body.parameters
    result = process_operation(
        body.operation,
        image_path=path,
        image_id=body.image_id,
        params=params,
    )
    if body.job_id:
        result["job_id"] = body.job_id
    if result.get("status") == "failed":
        raise HTTPException(status_code=400, detail=result.get("error") or "processing failed")
    return result


@app.post("/internal/image-metadata")
def internal_image_metadata(body: MetadataBody) -> dict[str, Any]:
    path = body.image_path or body.source_path
    result = read_metadata(image_path=path, image_id=body.image_id)
    if result.get("status") == "failed":
        raise HTTPException(status_code=400, detail=result.get("error") or "metadata failed")
    return result


app.mount("/mcp", mcp_asgi)