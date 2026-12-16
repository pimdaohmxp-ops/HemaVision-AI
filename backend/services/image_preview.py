from io import BytesIO
from PIL import Image
import base64


def create_image_preview(image, max_size=1600):

    preview = image.convert("RGB")

    preview.thumbnail(
        (max_size, max_size),
        Image.Resampling.LANCZOS
    )

    buffer = BytesIO()

    preview.save(buffer, format="PNG")

    png_bytes = buffer.getvalue()

    encoded = base64.b64encode(
        png_bytes
    ).decode("ascii")

    return {
        "mime_type": "image/png",
        "width": preview.width,
        "height": preview.height,
        "original_width": image.width,
        "original_height": image.height,
        "data_url": "data:image/png;base64," + encoded
    }
