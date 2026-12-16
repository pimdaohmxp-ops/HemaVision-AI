from .batch_classification import classify_cells
from .result_aggregation import aggregate_results
from .annotation_renderer import generate_annotated_image


def run_auto_annotation(
    image,
    detection_model,
    classification_model,
    detection_confidence=0.25,
    classification_threshold=0.60,
    iou=0.45,
    detection_imgsz=1280,
    classification_imgsz=224,
    device=0
):

    image = image.convert("RGB")

    # STEP 1: Shared DET720 V1 Detection
    from .det720_v1 import (
        detect, BOX_KEYS, FINAL_CONF,
        NMS_IOU, IMGSZ, MARGIN
    )
    import math

    result = detect(
        detection_model,
        image,
        device="cpu"
    )

    if len(result["final"]) != len(result["crops"]):
        raise RuntimeError("V1 crop count mismatch")

    detections = []

    for row, crop in zip(result["final"], result["crops"]):
        bbox = [float(row[k]) for k in BOX_KEYS]
        x1, y1, x2, y2 = bbox

        side = max(
            1,
            math.ceil(
                max(x2-x1, y2-y1) * (1+2*MARGIN)
            )
        )

        left = math.floor((x1+x2)/2-side/2)
        top = math.floor((y1+y2)/2-side/2)

        if crop.size != (360, 360) or crop.mode != "RGB":
            raise RuntimeError("Invalid V1 crop")

        detections.append({
            "bbox": bbox,
            "confidence": float(row["confidence"]),
            "v1_crop": crop,
            "crop_bbox": [
                max(0, left),
                max(0, top),
                min(image.width, left+side),
                min(image.height, top+side)
            ]
        })

    detection_confidence = FINAL_CONF
    iou = NMS_IOU
    detection_imgsz = IMGSZ

    # STEP 2: Crop and Classification
    cells = classify_cells(
        image=image,
        detections=detections,
        model=classification_model,
        imgsz=classification_imgsz,
        threshold=classification_threshold,
        device=device
    )

    # STEP 3: Result Aggregation
    summary = aggregate_results(
        cells,
        classification_model.names
    )

    # STEP 4: Annotation Rendering
    annotated_image = generate_annotated_image(
        image,
        cells
    )

    return {
        "task": "auto_annotation",
        "source": "MODEL_INFERENCE",
        "status": (
            "success"
            if cells
            else "no_detections"
        ),
        "image_size": {
            "width": image.width,
            "height": image.height
        },
        "settings": {
            "detection_confidence": detection_confidence,
            "classification_threshold": classification_threshold,
            "iou": iou,
            "detection_imgsz": detection_imgsz,
            "detection_pipeline": "DET720_V1",
            "tile_size": 480,
            "tile_overlap": 0.30,
            "crop_size": 360,
            "crop_margin": 0.15,
            "classification_imgsz": classification_imgsz
        },
        "summary": summary,
        "cells": cells,
        "annotated_image": annotated_image
    }
