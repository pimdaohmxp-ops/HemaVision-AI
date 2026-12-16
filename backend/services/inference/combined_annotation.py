from ..pipeline.auto_annotation import run_auto_annotation
from ..image_preview import create_image_preview
from .base import BaseInference


class CombinedAnnotationInference(BaseInference):

    def __init__(self, detector, classifier):

        super().__init__("Auto Annotation")

        self.detector = detector
        self.classifier = classifier

    def is_ready(self):

        return (
            self.detector.is_ready()
            and self.classifier.is_ready()
        )

    def load_model(self, model_path):

        raise ValueError(
            "Auto Annotation uses shared models."
        )

    def preprocess(self, image):

        return image.convert("RGB")

    def predict(
        self,
        image,
        confidence=0.25,
        iou=0.45
    ):

        self.ensure_ready()

        import torch

        result = run_auto_annotation(
            image=image,
            detection_model=self.detector.model,
            classification_model=self.classifier.model,
            detection_confidence=confidence,
            classification_threshold=0.60,
            iou=iou,
            detection_imgsz=1280,
            classification_imgsz=224,
            device=0 if torch.cuda.is_available() else "cpu"
        )

        return self.postprocess(result)

    def postprocess(self, result):

        annotated = result.pop("annotated_image")

        result["annotated_image"] = create_image_preview(
            annotated,
            max_size=1600
        )

        annotated.close()

        annotations = []

        for cell in result["cells"]:

            crop = cell.pop("crop_image")

            cell["crop_preview"] = create_image_preview(
                crop,
                max_size=360
            )

            crop.close()

            x1, y1, x2, y2 = cell["bbox"]

            annotations.append({
                "id": cell["cell_id"],
                "class_id": cell["class_id"],
                "class_name": cell["class_name"],
                "label": cell["class_name"],
                "confidence": cell["classification_confidence"],
                "shape_type": "rectangle",
                "points": [
                    [x1, y1],
                    [x2, y2]
                ],
                "bbox": {
                    "x1": x1,
                    "y1": y1,
                    "x2": x2,
                    "y2": y2
                },
                "review_status": "pending",
                "needs_review": cell["needs_review"]
            })

        result["annotations"] = annotations

        result["annotation_type"] = "rectangle"

        result["total_annotations"] = len(annotations)

        result["class_counts"] = {
            item["class_name"]: item["predicted_count"]
            for item in result["summary"]["class_distribution"]
        }

        result["coordinate_unit"] = "pixels"
        result["review_required"] = True

        result["image_width"] = result["image_size"]["width"]
        result["image_height"] = result["image_size"]["height"]

        return result
