
from pathlib import Path
from typing import Any
from collections import Counter

from PIL import Image

from .base import BaseInference


class DetectionInference(BaseInference):

    def __init__(self):
        super().__init__("Detection")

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

        try:
            from ultralytics import YOLO
        except ImportError as error:
            raise RuntimeError(
                "Ultralytics is not installed."
            ) from error

        model = YOLO(str(model_path))

        if model.task != "detect":
            raise ValueError(
                "The selected model is not a detection model."
            )

        self.model = model
        self.model_path = model_path
        self.ready = True

    def preprocess(
        self,
        image: Image.Image
    ) -> Image.Image:

        return image.convert("RGB")

    def predict(self, image, confidence=0.25, iou=0.45):
        self.ensure_ready()
        from ..pipeline.det720_v1 import detect
        from ..pipeline.v1_bridge import detection_payload
        return detection_payload(detect(self.model, image, device="cpu"), self.model)

    def postprocess(self, prediction):
        from ..pipeline.v1_bridge import detection_payload
        return detection_payload(prediction, self.model)
