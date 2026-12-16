from .cropping import crop_cell


def classify_cells(
    image,
    detections,
    model,
    imgsz=224,
    threshold=0.60,
    batch_size=16,
    device=0
):

    if not detections:
        return []

    cells = []

    for index, detection in enumerate(detections, 1):

        if "v1_crop" in detection:
            crop = {
                "image": detection["v1_crop"],
                "bbox": detection["bbox"],
                "crop_bbox": detection["crop_bbox"]
            }
        else:
            crop = crop_cell(
                image,
                detection["bbox"]
            )

        cells.append({
            "cell_id": index,
            "bbox": crop["bbox"],
            "crop_bbox": crop["crop_bbox"],
            "crop_image": crop["image"],
            "detection_confidence": detection.get("confidence")
        })

    for start in range(0, len(cells), batch_size):

        batch = cells[start:start + batch_size]

        predictions = model.predict(
            [cell["crop_image"] for cell in batch],
            imgsz=imgsz,
            device=device,
            verbose=False
        )

        if len(predictions) != len(batch):
            raise RuntimeError("Prediction count mismatch")

        for cell, result in zip(batch, predictions):

            scores = result.probs.data.cpu().tolist()

            ranked = sorted(
                [
                    {
                        "class_id": i,
                        "class_name": result.names[i],
                        "confidence": float(score)
                    }
                    for i, score in enumerate(scores)
                ],
                key=lambda x: x["confidence"],
                reverse=True
            )

            top1 = ranked[0]

            cell["class_id"] = top1["class_id"]
            cell["class_name"] = top1["class_name"]
            cell["classification_confidence"] = top1["confidence"]
            cell["top5"] = ranked[:5]
            cell["needs_review"] = top1["confidence"] < threshold

    return cells
