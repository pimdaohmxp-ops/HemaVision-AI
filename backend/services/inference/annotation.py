
from pathlib import Path
from typing import Any
from collections import Counter

from PIL import Image

from .base import BaseInference


class AnnotationInference(BaseInference):

    def __init__(self):
        super().__init__("Auto Annotation")
        self.annotation_type = None

    def load_model(
        self,
        model_path: Path
    ) -> None:

        self.ready = False
        self.model = None
        self.model_path = None
        self.annotation_type = None

        model_path = Path(model_path)

        if not model_path.is_file():
            raise FileNotFoundError(
                f"Model not found: {model_path}"
            )

        if model_path.suffix.lower() != ".pt":
            raise ValueError(
                "This adapter currently supports "
                "Ultralytics models (.pt)."
            )

        try:
            from ultralytics import YOLO
        except ImportError as error:
            raise RuntimeError(
                "Ultralytics is not installed."
            ) from error

        model = YOLO(str(model_path))

        if model.task not in {"detect", "segment"}:
            raise ValueError(
                "Auto Annotation requires a "
                "detection or segmentation model."
            )

        self.annotation_type = (
            "polygon"
            if model.task == "segment"
            else "rectangle"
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
            verbose=False
        )

        results = self.postprocess(predictions)

        results["image_width"] = image.width
        results["image_height"] = image.height

        return results

    def postprocess(
        self,
        prediction: Any
    ) -> dict[str, Any]:

        annotations = []
        class_counts = Counter()

        for result in prediction:

            if result.boxes is None:
                continue

            if len(result.boxes) == 0:
                continue

            polygons = None

            if self.annotation_type == "polygon":

                if result.masks is None:
                    raise RuntimeError(
                        "Segmentation masks unavailable."
                    )

                polygons = result.masks.xy

                if len(polygons) != len(result.boxes):
                    raise RuntimeError(
                        "Mask and box counts do not match."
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

                x1, y1, x2, y2 = [
                    float(value)
                    for value in coordinates
                ]

                if polygons is not None:

                    points = [
                        [float(point[0]), float(point[1])]
                        for point in polygons[index]
                    ]

                    if len(points) < 3:
                        raise RuntimeError(
                            "Invalid polygon annotation."
                        )

                    shape_type = "polygon"

                else:

                    points = [
                        [x1, y1],
                        [x2, y2]
                    ]

                    shape_type = "rectangle"

                annotation = {
                    "id": len(annotations) + 1,
                    "class_id": class_id,
                    "class_name": class_name,
                    "label": class_name,
                    "confidence": confidence,
                    "shape_type": shape_type,
                    "points": points,

                    "bbox": {
                        "x1": x1,
                        "y1": y1,
                        "x2": x2,
                        "y2": y2
                    },

                    "review_status": "pending"
                }

                annotations.append(annotation)
                class_counts[class_name] += 1

        return {
            "task": "auto_annotation",
            "annotation_type": self.annotation_type,
            "total_annotations": len(annotations),
            "class_counts": dict(class_counts),
            "annotations": annotations,
            "coordinate_unit": "pixels",
            "review_required": True
        }
