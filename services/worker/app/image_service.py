"""Image service."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from app import operations
from app.settings import Settings, ensure_storage_layout, get_settings


class ImageServiceError(Exception):
    pass


def resolve_image_path(
    storage_root: Path,
    image_path: str | None,
    image_id: str | None,
) -> Path:
    root = storage_root.resolve()
    if image_path:
        candidate = Path(image_path)
        if candidate.is_absolute():
            raise ImageServiceError("image_path must be relative to storage")
        full = (root / candidate).resolve()
        if not str(full).startswith(str(root)):
            raise ImageServiceError("image_path escapes storage root")
        return full
    if image_id:
        uploads = root / operations.UPLOADS_DIR
        matches = sorted(uploads.glob(f"{image_id}*"))
        if not matches:
            matches = sorted(uploads.rglob(f"*{image_id}*"))
        if not matches:
            raise ImageServiceError(f"No image found for id {image_id}")
        if len(matches) > 1:
            exact = [m for m in matches if m.stem == image_id or m.name.startswith(image_id)]
            if len(exact) == 1:
                return exact[0].resolve()
            raise ImageServiceError(f"Multiple images match id {image_id}")
        return matches[0].resolve()
    raise ImageServiceError("image_path or image_id is required")


def normalize_operation(operation: str) -> str:
    op = operation.lower().replace("-", "_")
    aliases = {
        "generate_thumbnail": "thumbnail",
        "extract_metadata": "metadata",
        "image_metadata": "metadata",
        "get_image_metadata": "metadata",
        "read_image_metadata": "metadata",
    }
    return aliases.get(op, op)


def _settings_or(settings: Settings | None) -> Settings:
    return settings or get_settings()


def process_operation(
    operation: str,
    *,
    image_path: str | None = None,
    image_id: str | None = None,
    params: dict[str, Any] | None = None,
    settings: Settings | None = None,
) -> dict[str, Any]:
    cfg = _settings_or(settings)
    operations.configure_pillow(cfg.max_image_pixels)
    ensure_storage_layout(cfg.storage_root)
    params = params or {}

    try:
        source = resolve_image_path(cfg.storage_root, image_path, image_id)
    except ImageServiceError as exc:
        return operations.OperationResult(status="failed", error=str(exc)).to_dict()

    op = normalize_operation(operation)

    if op == "compress":
        result = operations.compress(source, cfg.storage_root, quality=int(params.get("quality", 85)))
    elif op == "convert":
        target = params.get("format") or params.get("target_format")
        if not target:
            return operations.OperationResult(status="failed", error="format is required for convert").to_dict()
        result = operations.convert(source, cfg.storage_root, str(target))
    elif op == "crop":
        result = operations.crop(
            source,
            cfg.storage_root,
            x=int(params["x"]),
            y=int(params["y"]),
            width=int(params["width"]),
            height=int(params["height"]),
        )
    elif op == "resize":
        result = operations.resize(
            source,
            cfg.storage_root,
            width=params.get("width"),
            height=params.get("height"),
            preserve_aspect=bool(params.get("preserve_aspect", True)),
        )
    elif op == "thumbnail":
        result = operations.thumbnail(
            source,
            cfg.storage_root,
            width=params.get("width"),
            height=params.get("height"),
            max_size=params.get("max_size"),
        )
    else:
        result = operations.OperationResult(status="failed", error=f"Unknown operation: {operation}")

    return result.to_dict()


def read_metadata(
    *,
    image_path: str | None = None,
    image_id: str | None = None,
    settings: Settings | None = None,
) -> dict[str, Any]:
    cfg = _settings_or(settings)
    operations.configure_pillow(cfg.max_image_pixels)
    ensure_storage_layout(cfg.storage_root)
    try:
        source = resolve_image_path(cfg.storage_root, image_path, image_id)
    except ImageServiceError as exc:
        return operations.OperationResult(status="failed", error=str(exc)).to_dict()
    return operations.metadata(source, cfg.storage_root).to_dict()


image_metadata = read_metadata
