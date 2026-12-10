"""MCP image tools."""

from __future__ import annotations

from typing import Any

import httpx
from mcp.server import MCPServer

from app.image_service import process_operation, read_metadata
from app.settings import get_settings

mcp = MCPServer("PixelPlay Image Worker")


async def _record_history(
    operation: str,
    result: dict[str, Any],
    *,
    image_path: str | None,
    image_id: str | None,
    parameters: dict[str, Any],
) -> None:
    settings = get_settings()
    if not settings.laravel_api_url:
        return
    url = f"{settings.laravel_api_url.rstrip('/')}/api/internal/processing-history"
    payload = {
        "source": "mcp",
        "operation": operation,
        "image_path": image_path,
        "image_id": image_id,
        "parameters": parameters,
        "status": result.get("status"),
        "output_path": result.get("output_path"),
        "output_size": result.get("output_size"),
        "output_format": result.get("output_format"),
        "output_width": result.get("output_width"),
        "output_height": result.get("output_height"),
        "processing_time_ms": result.get("processing_time_ms"),
        "metadata": result.get("metadata"),
        "error": result.get("error"),
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            await client.post(url, json=payload)
    except httpx.HTTPError:
        pass


def _tool_result(result: dict[str, Any]) -> dict[str, Any]:
    if result.get("status") == "failed":
        raise ValueError(result.get("error") or "operation failed")
    return result


@mcp.tool()
async def compress_image(
    image_path: str | None = None,
    image_id: str | None = None,
    quality: int = 85,
) -> dict[str, Any]:
    """Compress image."""
    params = {"quality": quality}
    result = process_operation(
        "compress",
        image_path=image_path,
        image_id=image_id,
        params=params,
    )
    await _record_history("compress", result, image_path=image_path, image_id=image_id, parameters=params)
    return _tool_result(result)


@mcp.tool()
async def convert_image(
    image_path: str | None = None,
    image_id: str | None = None,
    format: str = "webp",
) -> dict[str, Any]:
    """Convert image format."""
    params = {"format": format}
    result = process_operation(
        "convert",
        image_path=image_path,
        image_id=image_id,
        params=params,
    )
    await _record_history("convert", result, image_path=image_path, image_id=image_id, parameters=params)
    return _tool_result(result)


@mcp.tool()
async def crop_image(
    image_path: str | None = None,
    image_id: str | None = None,
    x: int = 0,
    y: int = 0,
    width: int = 1,
    height: int = 1,
) -> dict[str, Any]:
    """Crop image."""
    params = {"x": x, "y": y, "width": width, "height": height}
    result = process_operation(
        "crop",
        image_path=image_path,
        image_id=image_id,
        params=params,
    )
    await _record_history("crop", result, image_path=image_path, image_id=image_id, parameters=params)
    return _tool_result(result)


@mcp.tool()
async def resize_image(
    image_path: str | None = None,
    image_id: str | None = None,
    width: int | None = None,
    height: int | None = None,
    preserve_aspect: bool = True,
) -> dict[str, Any]:
    """Resize image."""
    params = {"width": width, "height": height, "preserve_aspect": preserve_aspect}
    result = process_operation(
        "resize",
        image_path=image_path,
        image_id=image_id,
        params=params,
    )
    await _record_history("resize", result, image_path=image_path, image_id=image_id, parameters=params)
    return _tool_result(result)


@mcp.tool()
async def thumbnail_image(
    image_path: str | None = None,
    image_id: str | None = None,
    width: int | None = None,
    height: int | None = None,
    max_size: int = 256,
) -> dict[str, Any]:
    """Create thumbnail."""
    params = {"width": width, "height": height, "max_size": max_size}
    result = process_operation(
        "thumbnail",
        image_path=image_path,
        image_id=image_id,
        params=params,
    )
    await _record_history("thumbnail", result, image_path=image_path, image_id=image_id, parameters=params)
    return _tool_result(result)


@mcp.tool()
async def read_image_metadata(
    image_path: str | None = None,
    image_id: str | None = None,
) -> dict[str, Any]:
    """Read image metadata."""
    result = read_metadata(image_path=image_path, image_id=image_id)
    await _record_history(
        "metadata",
        result,
        image_path=image_path,
        image_id=image_id,
        parameters={},
    )
    return _tool_result(result)
