"""Pillow operations."""

from __future__ import annotations

import re
import time
import uuid
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from PIL import Image, UnidentifiedImageError

UPLOADS_DIR = "uploads"
PROCESSED_DIR = "processed"
THUMBNAILS_DIR = "thumbnails"

FORMAT_ALIASES = {
    "jpeg": "JPEG",
    "jpg": "JPEG",
    "png": "PNG",
    "webp": "WEBP",
}


@dataclass
class OperationResult:
    status: str
    output_path: str | None = None
    output_size: int | None = None
    output_format: str | None = None
    output_width: int | None = None
    output_height: int | None = None
    processing_time_ms: int = 0
    metadata: dict[str, Any] | None = None
    error: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def configure_pillow(max_pixels: int) -> None:
    Image.MAX_IMAGE_PIXELS = max_pixels


def relative_to_storage(storage_root: Path, path: Path) -> str:
    return path.resolve().relative_to(storage_root.resolve()).as_posix()


def _elapsed_ms(start: float) -> int:
    return int((time.perf_counter() - start) * 1000)


def _failed(error: str, start: float) -> OperationResult:
    return OperationResult(status="failed", processing_time_ms=_elapsed_ms(start), error=error)


def _normalize_format(fmt: str) -> str:
    key = fmt.lower().lstrip(".")
    if key not in FORMAT_ALIASES:
        raise ValueError(f"Unsupported format: {fmt}")
    return FORMAT_ALIASES[key]


def _extension_for_format(fmt: str) -> str:
    normalized = _normalize_format(fmt)
    if normalized == "JPEG":
        return ".jpg"
    return f".{normalized.lower()}"


def _open_image(image_path: Path) -> tuple[Image.Image, str]:
    """Open an image and keep its format.

    ``Image.copy()`` clears ``.format``, so callers must capture it here.
    """
    with Image.open(image_path) as img:
        fmt = img.format or image_path.suffix.lstrip(".") or "PNG"
        return img.copy(), fmt


def _format_for_compress(source_fmt: str, img: Image.Image) -> str:
    """Compress uses a quality slider — prefer JPEG/WebP, not lossless PNG."""
    normalized = source_fmt.upper()
    if normalized in ("JPEG", "JPG"):
        return "JPEG"
    if normalized == "WEBP":
        return "WEBP"
    if img.mode in ("RGBA", "LA", "PA") or (img.mode == "P" and "transparency" in img.info):
        return "WEBP"
    return "JPEG"


def _prepare_for_save(img: Image.Image, fmt: str) -> Image.Image:
    normalized = _normalize_format(fmt)
    if normalized == "JPEG" and img.mode in ("RGBA", "LA", "P"):
        base = Image.new("RGB", img.size, (255, 255, 255))
        source = img.convert("RGBA") if img.mode == "P" else img
        base.paste(source, mask=source.split()[-1])
        return base
    if normalized in ("PNG", "WEBP") and img.mode == "P":
        return img.convert("RGBA")
    return img


def _filename_stem(source: Path) -> str:
    stem = re.sub(r"[^a-zA-Z0-9._-]+", "-", source.stem).strip("-._")
    stem = re.sub(r"-{2,}", "-", stem)
    return (stem[:48] or "image").lower()


def _output_path(storage_root: Path, subdir: str, fmt: str, *, source: Path, operation: str) -> Path:
    dest_dir = storage_root / subdir
    dest_dir.mkdir(parents=True, exist_ok=True)
    short_id = uuid.uuid4().hex[:8]
    name = f"{_filename_stem(source)}-{operation}-{short_id}{_extension_for_format(fmt)}"
    return dest_dir / name


def _save_image(img: Image.Image, dest: Path, fmt: str, **kwargs: Any) -> Image.Image:
    prepared = _prepare_for_save(img, fmt)
    normalized = _normalize_format(fmt)
    save_kwargs: dict[str, Any] = {"format": normalized}
    save_kwargs.update(kwargs)
    if normalized == "JPEG" and "quality" not in save_kwargs:
        save_kwargs.setdefault("quality", 85)
    prepared.save(dest, **save_kwargs)
    return prepared


def _result_from_file(
    storage_root: Path,
    dest: Path,
    start: float,
    metadata: dict[str, Any] | None = None,
) -> OperationResult:
    with Image.open(dest) as out:
        width, height = out.size
        out_format = out.format
    size = dest.stat().st_size
    return OperationResult(
        status="completed",
        output_path=relative_to_storage(storage_root, dest),
        output_size=size,
        output_format=out_format,
        output_width=width,
        output_height=height,
        processing_time_ms=_elapsed_ms(start),
        metadata=metadata,
    )


def compress(
    image_path: Path,
    storage_root: Path,
    quality: int = 85,
) -> OperationResult:
    start = time.perf_counter()
    if not (10 <= quality <= 100):
        return _failed("quality must be between 10 and 100", start)
    if not image_path.is_file():
        return _failed(f"Image not found: {image_path}", start)
    try:
        img, source_fmt = _open_image(image_path)
        fmt = _format_for_compress(source_fmt, img)
        dest = _output_path(storage_root, PROCESSED_DIR, fmt, source=image_path, operation="compress")
        saved = _save_image(img, dest, fmt, quality=quality, optimize=True)
        return _result_from_file(
            storage_root,
            dest,
            start,
            {"source_quality": quality, "source_format": source_fmt, "saved_mode": saved.mode},
        )
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        return _failed(str(exc), start)


def convert(
    image_path: Path,
    storage_root: Path,
    target_format: str,
) -> OperationResult:
    start = time.perf_counter()
    if not image_path.is_file():
        return _failed(f"Image not found: {image_path}", start)
    try:
        normalized = _normalize_format(target_format)
        img, _source_fmt = _open_image(image_path)
        dest = _output_path(
            storage_root,
            PROCESSED_DIR,
            normalized,
            source=image_path,
            operation="convert",
        )
        saved = _save_image(img, dest, normalized)
        return _result_from_file(storage_root, dest, start, {"target_format": normalized, "saved_mode": saved.mode})
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        return _failed(str(exc), start)


def crop(
    image_path: Path,
    storage_root: Path,
    x: int,
    y: int,
    width: int,
    height: int,
) -> OperationResult:
    start = time.perf_counter()
    if width <= 0 or height <= 0:
        return _failed("width and height must be positive", start)
    if not image_path.is_file():
        return _failed(f"Image not found: {image_path}", start)
    try:
        img, source_fmt = _open_image(image_path)
        img_w, img_h = img.size
        if x < 0 or y < 0 or x + width > img_w or y + height > img_h:
            return _failed(
                f"Crop rectangle ({x},{y},{width},{height}) exceeds image bounds ({img_w}x{img_h})",
                start,
            )
        cropped = img.crop((x, y, x + width, y + height))
        fmt = source_fmt
        dest = _output_path(storage_root, PROCESSED_DIR, fmt, source=image_path, operation="crop")
        _save_image(cropped, dest, fmt)
        return _result_from_file(
            storage_root,
            dest,
            start,
            {"crop": {"x": x, "y": y, "width": width, "height": height}},
        )
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        return _failed(str(exc), start)


def resize(
    image_path: Path,
    storage_root: Path,
    width: int | None = None,
    height: int | None = None,
    preserve_aspect: bool = True,
) -> OperationResult:
    start = time.perf_counter()
    if width is None and height is None:
        return _failed("width and/or height required", start)
    if width is not None and width <= 0:
        return _failed("width must be positive", start)
    if height is not None and height <= 0:
        return _failed("height must be positive", start)
    if not image_path.is_file():
        return _failed(f"Image not found: {image_path}", start)
    try:
        img, source_fmt = _open_image(image_path)
        src_w, src_h = img.size
        target_w, target_h = width, height
        if preserve_aspect:
            if width is not None and height is not None:
                img.thumbnail((width, height), Image.Resampling.LANCZOS)
                target_w, target_h = img.size
            elif width is not None:
                ratio = width / src_w
                target_h = max(1, round(src_h * ratio))
                img = img.resize((width, target_h), Image.Resampling.LANCZOS)
                target_w, target_h = img.size
            else:
                ratio = height / src_h
                target_w = max(1, round(src_w * ratio))
                img = img.resize((target_w, height), Image.Resampling.LANCZOS)
                target_w, target_h = img.size
        else:
            if width is None:
                width = src_w
            if height is None:
                height = src_h
            img = img.resize((width, height), Image.Resampling.LANCZOS)
            target_w, target_h = img.size
        fmt = source_fmt
        dest = _output_path(storage_root, PROCESSED_DIR, fmt, source=image_path, operation="resize")
        _save_image(img, dest, fmt)
        return _result_from_file(
            storage_root,
            dest,
            start,
            {
                "resize": {
                    "width": target_w,
                    "height": target_h,
                    "preserve_aspect": preserve_aspect,
                }
            },
        )
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        return _failed(str(exc), start)


def thumbnail(
    image_path: Path,
    storage_root: Path,
    width: int | None = None,
    height: int | None = None,
    max_size: int | None = 256,
) -> OperationResult:
    start = time.perf_counter()
    if width is None and height is None:
        width = max_size or 256
        height = max_size or 256
    if not image_path.is_file():
        return _failed(f"Image not found: {image_path}", start)
    try:
        img, source_fmt = _open_image(image_path)
        thumb = img.copy()
        thumb.thumbnail((width or max_size or 256, height or max_size or 256), Image.Resampling.LANCZOS)
        fmt = source_fmt
        dest = _output_path(
            storage_root,
            THUMBNAILS_DIR,
            fmt,
            source=image_path,
            operation="thumbnail",
        )
        _save_image(thumb, dest, fmt)
        return _result_from_file(
            storage_root,
            dest,
            start,
            {"thumbnail": {"width": thumb.width, "height": thumb.height}},
        )
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        return _failed(str(exc), start)


def metadata(image_path: Path, storage_root: Path) -> OperationResult:
    start = time.perf_counter()
    if not image_path.is_file():
        return _failed(f"Image not found: {image_path}", start)
    try:
        size = image_path.stat().st_size
        with Image.open(image_path) as img:
            metadata: dict[str, Any] = {
                "filename": image_path.name,
                "width": img.width,
                "height": img.height,
                "format": img.format,
                "mode": img.mode,
                "size_bytes": size,
            }
            exif = img.getexif()
            if exif:
                metadata["exif"] = {str(k): str(v) for k, v in exif.items()}
        rel = relative_to_storage(storage_root, image_path)
        return OperationResult(
            status="completed",
            output_path=rel,
            output_size=size,
            output_format=metadata.get("format"),
            output_width=metadata.get("width"),
            output_height=metadata.get("height"),
            processing_time_ms=_elapsed_ms(start),
            metadata=metadata,
        )
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        return _failed(str(exc), start)