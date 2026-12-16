from PIL import Image, ImageOps
import math


def crop_cell(image, bbox, margin=0.10, size=360):

    image = image.convert("RGB")

    x1, y1, x2, y2 = map(float, bbox)

    if not all(math.isfinite(v) for v in (x1, y1, x2, y2)):
        raise ValueError("Invalid coordinates")

    if x2 <= x1 or y2 <= y1:
        raise ValueError("Invalid bounding box")

    px = (x2 - x1) * margin
    py = (y2 - y1) * margin

    left = max(0, math.floor(x1 - px))
    top = max(0, math.floor(y1 - py))
    right = min(image.width, math.ceil(x2 + px))
    bottom = min(image.height, math.ceil(y2 + py))

    if right <= left or bottom <= top:
        raise ValueError("Invalid crop area")

    crop = image.crop((left, top, right, bottom))

    crop = ImageOps.pad(
        crop,
        (size, size),
        method=Image.Resampling.LANCZOS,
        color=(240, 230, 220)
    )

    return {
        "image": crop,
        "bbox": [x1, y1, x2, y2],
        "crop_bbox": [left, top, right, bottom]
    }
