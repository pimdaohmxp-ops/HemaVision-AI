
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any
from PIL import Image


class BaseInference(ABC):

    def __init__(self, module_name: str):

        self.module_name = module_name
        self.model = None
        self.model_path: Path | None = None
        self.ready = False

    @abstractmethod
    def load_model(self, model_path: Path) -> None:
        """Load the AI model."""
        raise NotImplementedError

    @abstractmethod
    def preprocess(
        self,
        image: Image.Image
    ) -> Any:
        """Prepare the image for inference."""
        raise NotImplementedError

    @abstractmethod
    def predict(
        self,
        image: Image.Image,
        confidence: float = 0.25,
        iou: float = 0.45
    ) -> dict[str, Any]:
        """Run model inference."""
        raise NotImplementedError

    @abstractmethod
    def postprocess(
        self,
        prediction: Any
    ) -> dict[str, Any]:
        """Convert predictions into API results."""
        raise NotImplementedError

    def is_ready(self) -> bool:

        return self.ready and self.model is not None

    def get_status(self) -> dict[str, Any]:

        return {
            "module": self.module_name,
            "ready": self.is_ready(),
            "model_path": (
                str(self.model_path)
                if self.model_path
                else None
            )
        }

    def ensure_ready(self) -> None:

        if not self.is_ready():
            raise RuntimeError(
                f"{self.module_name} model is not ready."
            )
