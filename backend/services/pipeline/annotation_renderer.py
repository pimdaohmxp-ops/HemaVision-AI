from PIL import ImageDraw, ImageFont


def generate_annotated_image(image, cells):

    canvas = image.convert("RGB").copy()
    draw = ImageDraw.Draw(canvas)

    font_size = max(16, int(canvas.width * 0.009))
    line_width = max(2, int(canvas.width * 0.002))

    try:
        font = ImageFont.truetype("arial.ttf", font_size)
    except OSError:
        font = ImageFont.load_default()

    for cell in cells:

        x1, y1, x2, y2 = map(int, cell["bbox"])

        review = cell["needs_review"]

        color = (
            (230, 140, 20)
            if review
            else (22, 163, 74)
        )

        confidence = cell["classification_confidence"]
        name = cell["class_name"]

        label = f"{name} {confidence:.1%}"

        if review:
            label += " | REVIEW"

        draw.rectangle(
            (x1, y1, x2, y2),
            outline=color,
            width=line_width
        )

        text_box = draw.textbbox(
            (0, 0), label, font=font
        )

        tw = text_box[2] - text_box[0]
        th = text_box[3] - text_box[1]

        pad = 6

        tx = max(
            0,
            min(x1, canvas.width - tw - pad * 2)
        )

        ty = max(0, y1 - th - pad * 2)

        draw.rectangle(
            (tx, ty, tx + tw + pad * 2,
             ty + th + pad * 2),
            fill=color
        )

        draw.text(
            (tx + pad, ty + pad - text_box[1]),
            label,
            font=font,
            fill="white"
        )

    return canvas
