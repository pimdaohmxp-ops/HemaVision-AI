
from pathlib import Path
from typing import Any
from collections import Counter

from PIL import Image

from .base import BaseInference


class SegmentationInference(BaseInference):

    def __init__(self):
        super().__init__("Segmentation")

    def load_model(
        self,
        model_path: Path
    ) -> None:

        self.ready = False
        self.model = None
        self.model_path = None

        model_path = Path(model_path)

        if not model_path.is_file():
            raise FileNotFoundError(
                f"Model not found: {model_path}"
            )

        if model_path.suffix.lower() != ".pt":
            raise ValueError(
                "This adapter currently supports "
                "Ultralytics segmentation models (.pt)."
            )

        try:
            from ultralytics import YOLO
        except ImportError as error:
            raise RuntimeError(
                "Ultralytics is not installed."
            ) from error

        model = YOLO(str(model_path))

        if model.task != "segment":
            raise ValueError(
                "The selected model is not "
                "a segmentation model."
            )

        self.model = model
        self.model_path = model_path
        self.ready = True

    def preprocess(
        self,
        image: Image.Image
    ) -> Image.Image:

        return image.convert("RGB")

    def predict(
        self,
        image: Image.Image,
        confidence: float = 0.25,
        iou: float = 0.45
    ) -> dict[str, Any]:

        self.ensure_ready()

        processed_image = self.preprocess(image)

        predictions = self.model.predict(
            source=processed_image,
            conf=confidence,
            iou=iou,
            retina_masks=True,
            verbose=False
        )

        return self.postprocess(predictions)

    def postprocess(
        self,
        prediction: Any
    ) -> dict[str, Any]:

        segments = []
        class_counts = Counter()

        for result in prediction:

            if result.boxes is None:
                continue

            if len(result.boxes) == 0:
                continue

            if result.masks is None:
                raise RuntimeError(
                    "Segmentation masks unavailable."
                )

            polygons = result.masks.xy

            if len(polygons) != len(result.boxes):
                raise RuntimeError(
                    "Mask and bounding box counts "
                    "do not match."
                )

            for index, box in enumerate(result.boxes):

                class_id = int(
                    box.cls[0].item()
                )

                class_name = str(
                    result.names[class_id]
                )

                confidence = float(
                    box.conf[0].item()
                )

                coordinates = (
                    box.xyxy[0]
                    .detach()
                    .cpu()
                    .tolist()
                )

                polygon = [
                    [float(point[0]), float(point[1])]
                    for point in polygons[index]
                ]

                mask = result.masks.data[index]

                mask_area = int(
                    (mask > 0.5).sum().item()
                )

                segment = {
                    "id": len(segments) + 1,
                    "class_id": class_id,
                    "class_name": class_name,
                    "confidence": confidence,

                    "bbox": {
                        "x1": float(coordinates[0]),
                        "y1": float(coordinates[1]),
                        "x2": float(coordinates[2]),
                        "y2": float(coordinates[3])
                    },

                    "polygon": polygon,
                    "mask_area_pixels": mask_area,
                    "polygon_points": len(polygon)
                }

                segments.append(segment)

                class_counts[class_name] += 1

        return {
            "task": "segmentation",
            "segmentation_type": "instance",
            "total_cells": len(segments),
            "class_counts": dict(class_counts),
            "segments": segments,
            "coordinate_format": "xyxy",
            "coordinate_unit": "pixels",
            "mask_format": "polygon"
        }
