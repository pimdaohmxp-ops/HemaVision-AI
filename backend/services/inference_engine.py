
from pathlib import Path
from typing import Any
from threading import RLock

from PIL import Image

from .inference.base import BaseInference
from .inference.detection import DetectionInference
from .inference.classification import ClassificationInference
from .inference.segmentation import SegmentationInference
from .inference.combined_annotation import CombinedAnnotationInference


class InferenceEngine:

    def __init__(self):

        self.adapters: dict[str, BaseInference] = {
            "Detection": DetectionInference(),
            "Classification": ClassificationInference(),
            "Segmentation": SegmentationInference()
        }

        self.adapters["Auto Annotation"] = (
            CombinedAnnotationInference(
                self.adapters["Detection"],
                self.adapters["Classification"]
            )
        )

        self.locks = {
            name: RLock()
            for name in self.adapters
        }

        shared_lock = RLock()

        for name in (
            "Detection",
            "Classification",
            "Auto Annotation"
        ):
            self.locks[name] = shared_lock

    def get_supported_modules(self) -> list[str]:

        return list(self.adapters.keys())

    def get_adapter(
        self,
        module_name: str
    ) -> BaseInference:

        if module_name not in self.adapters:
            raise ValueError(
                f"Unsupported module: {module_name}"
            )

        return self.adapters[module_name]

    def is_ready(
        self,
        module_name: str
    ) -> bool:

        adapter = self.get_adapter(module_name)

        with self.locks[module_name]:
            return adapter.is_ready()

    def load_model(
        self,
        module_name: str,
        model_path: str | Path
    ) -> dict[str, Any]:

        adapter = self.get_adapter(module_name)

        with self.locks[module_name]:

            adapter.load_model(
                Path(model_path)
            )

            return adapter.get_status()

    def get_model_status(
        self,
        module_name: str
    ) -> dict[str, Any]:

        adapter = self.get_adapter(module_name)

        with self.locks[module_name]:
            return adapter.get_status()

    def get_all_statuses(
        self
    ) -> list[dict[str, Any]]:

        return [
            self.get_model_status(name)
            for name in self.adapters
        ]

    def analyze(
        self,
        module_name: str,
        image: Image.Image,
        confidence: float = 0.25,
        iou: float = 0.45
    ) -> dict[str, Any]:

        adapter = self.get_adapter(module_name)

        if not isinstance(image, Image.Image):
            raise TypeError(
                "Input must be a PIL image."
            )

        if not 0.0 <= confidence <= 1.0:
            raise ValueError(
                "Confidence must be between 0 and 1."
            )

        if not 0.0 <= iou <= 1.0:
            raise ValueError(
                "IoU must be between 0 and 1."
            )

        with self.locks[module_name]:

            if not adapter.is_ready():

                return {
                    "status": "model_pending",
                    "module": module_name,
                    "model_ready": False,
                    "message": (
                        f"{module_name} model "
                        "has not been loaded yet."
                    ),
                    "results": None
                }

            results = adapter.predict(
                image=image,
                confidence=confidence,
                iou=iou
            )

            return {
                "status": "success",
                "module": module_name,
                "model_ready": True,
                "message": (
                    "AI analysis completed successfully."
                ),
                "results": results
            }


inference_engine = InferenceEngine()
