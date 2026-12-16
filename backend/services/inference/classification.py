
from pathlib import Path
from typing import Any

from PIL import Image

from .base import BaseInference


class ClassificationInference(BaseInference):

    def __init__(self):
        super().__init__("Classification")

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
                "Ultralytics classification models (.pt)."
            )

        try:
            from ultralytics import YOLO
        except ImportError as error:
            raise RuntimeError(
                "Ultralytics is not installed."
            ) from error

        model = YOLO(str(model_path))

        if model.task != "classify":
            raise ValueError(
                "The selected model is not "
                "a classification model."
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
            verbose=False
        )

        results = self.postprocess(predictions)

        results["confidence_threshold"] = confidence

        results["accepted"] = (
            results["confidence"] >= confidence
        )

        return results

    def postprocess(
        self,
        prediction: Any
    ) -> dict[str, Any]:

        if len(prediction) == 0:
            raise RuntimeError(
                "No classification results returned."
            )

        result = prediction[0]

        if result.probs is None:
            raise RuntimeError(
                "Classification probabilities unavailable."
            )

        probabilities = (
            result.probs.data
            .detach()
            .cpu()
            .tolist()
        )

        class_probabilities = []

        for class_id, probability in enumerate(
            probabilities
        ):

            class_probabilities.append({
                "class_id": class_id,
                "class_name": str(
                    result.names[class_id]
                ),
                "confidence": float(probability)
            })

        if not class_probabilities:
            raise RuntimeError(
                "No class probabilities returned."
            )

        class_probabilities.sort(
            key=lambda item: item["confidence"],
            reverse=True
        )

        top_prediction = class_probabilities[0]

        return {
            "task": "classification",
            "class_id": top_prediction["class_id"],
            "class_name": top_prediction["class_name"],
            "confidence": top_prediction["confidence"],
            "total_classes": len(class_probabilities),
            "top_predictions": class_probabilities[:5],
            "class_probabilities": class_probabilities
        }
