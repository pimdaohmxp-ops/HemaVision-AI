
from io import BytesIO

from PIL import Image, UnidentifiedImageError
from fastapi import HTTPException


MAX_FILE_SIZE = 20 * 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000

ALLOWED_FORMATS = {
    "JPEG",
    "PNG",
    "WEBP", "TIFF"
}


def inspect_image(
    file_bytes: bytes,
    filename: str
):
    if not file_bytes:
        raise HTTPException(
            status_code=400,
            detail="Image file is empty"
        )

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Image exceeds 20 MB"
        )

    try:
        with Image.open(
            BytesIO(file_bytes)
        ) as image:

            image_format = image.format
            width, height = image.size
            mode = image.mode

            if image_format not in ALLOWED_FORMATS:
                raise HTTPException(
                    status_code=415,
                    detail="Unsupported image format"
                )

            if width * height > MAX_IMAGE_PIXELS:
                raise HTTPException(
                    status_code=413,
                    detail="Image resolution is too large"
                )

            image.verify()

        with Image.open(BytesIO(file_bytes)) as image:
            image.load()

        return {
            "filename": filename,
            "format": image_format,
            "width": width,
            "height": height,
            "mode": mode,
            "size_bytes": len(file_bytes),
            "size_mb": round(
                len(file_bytes) / (1024 * 1024),
                4
            )
        }

    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid or corrupted image"
        )


def load_image(
    file_bytes: bytes
) -> Image.Image:

    try:
        with Image.open(
            BytesIO(file_bytes)
        ) as image:

            image.load()

            return image.convert("RGB")

    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError
    ):
        raise HTTPException(
            status_code=400,
            detail="Unable to load image for analysis"
        )

