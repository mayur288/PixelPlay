from pathlib import Path

import pytest
from PIL import Image

from app import operations


@pytest.fixture
def storage(tmp_path: Path) -> Path:
    for subdir in ("uploads", "processed", "thumbnails"):
        (tmp_path / subdir).mkdir()
    return tmp_path


def _sample_png(storage: Path) -> Path:
    path = storage / "uploads" / "sample.png"
    img = Image.new("RGBA", (100, 80), (255, 0, 0, 128))
    img.save(path, format="PNG")
    return path


def _sample_jpeg(storage: Path) -> Path:
    path = storage / "uploads" / "sample.jpg"
    img = Image.new("RGB", (400, 300), (40, 120, 200))
    img.save(path, format="JPEG", quality=95)
    return path


def test_compress_produces_smaller_or_valid_output(storage: Path) -> None:
    source = _sample_png(storage)
    result = operations.compress(source, storage, quality=50)
    assert result.status == "completed"
    assert result.output_path and result.output_path.startswith("processed/")
    assert (storage / result.output_path).is_file()
    assert result.output_width == 100
    assert result.output_height == 80
    assert result.output_size is not None
    assert result.output_format == "WEBP"


def test_compress_jpeg_stays_smaller(storage: Path) -> None:
    source = _sample_jpeg(storage)
    original_size = source.stat().st_size
    result = operations.compress(source, storage, quality=50)
    assert result.status == "completed"
    assert result.output_format == "JPEG"
    assert result.output_path.endswith(".jpg")
    assert result.output_size is not None
    assert result.output_size < original_size


def test_convert_to_webp(storage: Path) -> None:
    source = _sample_png(storage)
    result = operations.convert(source, storage, "webp")
    assert result.status == "completed"
    assert result.output_format == "WEBP"
    assert result.output_path.endswith(".webp")


def test_convert_jpeg_flattens_transparency(storage: Path) -> None:
    source = _sample_png(storage)
    result = operations.convert(source, storage, "jpeg")
    assert result.status == "completed"
    assert result.output_format == "JPEG"


def test_crop_within_bounds(storage: Path) -> None:
    source = _sample_png(storage)
    result = operations.crop(source, storage, x=10, y=10, width=30, height=20)
    assert result.status == "completed"
    assert result.output_width == 30
    assert result.output_height == 20


def test_crop_out_of_bounds_fails(storage: Path) -> None:
    source = _sample_png(storage)
    result = operations.crop(source, storage, x=90, y=0, width=20, height=20)
    assert result.status == "failed"
    assert result.error


def test_resize_preserves_aspect(storage: Path) -> None:
    source = _sample_png(storage)
    result = operations.resize(source, storage, width=50, preserve_aspect=True)
    assert result.status == "completed"
    assert result.output_width == 50
    assert result.output_height == 40


def test_thumbnail(storage: Path) -> None:
    source = _sample_png(storage)
    result = operations.thumbnail(source, storage, max_size=32)
    assert result.status == "completed"
    assert result.output_path.startswith("thumbnails/")
    assert "sample-thumbnail-" in result.output_path
    assert result.output_width is not None and result.output_width <= 32
    assert result.output_height is not None and result.output_height <= 32


def test_metadata(storage: Path) -> None:
    source = _sample_png(storage)
    result = operations.metadata(source, storage)
    assert result.status == "completed"
    assert result.metadata
    assert result.metadata["width"] == 100
    assert result.metadata["height"] == 80
    assert result.metadata["format"] == "PNG"
    assert result.output_path == "uploads/sample.png"


def test_output_filenames_are_readable(storage: Path) -> None:
    source = _sample_png(storage)
    result = operations.compress(source, storage, quality=70)
    assert result.status == "completed"
    assert result.output_path is not None
    filename = Path(result.output_path).name
    assert filename.startswith("sample-compress-")
    assert filename.endswith(".webp")