
from pathlib import Path

from .inference_engine import inference_engine


BASE_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BASE_DIR / "models"


class ModelManager:

    def __init__(self):

        self.registry = {
            "Detection": {
                "folder": "detection",
                "description": "Blood cell detection and counting",
            },

            "Classification": {
                "folder": "classification",
                "description": "Blood cell type classification",
            },

            "Segmentation": {
                "folder": "segmentation",
                "description": "Whole-cell instance segmentation",
            },

            "Auto Annotation": {
                "folder": "annotation",
                "description": "Automatic blood cell annotation",
            },
        }

    def get_model_files(self, module_name):

        if module_name not in self.registry:
            return []

        folder = self.registry[module_name]["folder"]
        model_path = MODELS_DIR / folder

        if not model_path.exists():
            return []

        supported_extensions = {
            ".pt",
            ".pth",
            ".onnx",
            ".keras",
            ".h5",
            ".tflite",
        }

        return sorted([
            file.name
            for file in model_path.iterdir()
            if file.is_file()
            and file.suffix.lower() in supported_extensions
        ])

    def get_model_status(self):

        models = []

        for name, config in self.registry.items():

            files = self.get_model_files(name)

            engine_status = (
                inference_engine.get_model_status(name)
            )

            loaded_model = (
                Path(engine_status["model_path"]).name
                if engine_status["model_path"]
                else None
            )

            models.append({
                "name": name,
                "description": config["description"],
                "ready": engine_status["ready"],
                "files_found": files,
                "file_count": len(files),
                "loaded_model": loaded_model,
            })

        return models

    def is_ready(self, module_name):

        if module_name not in self.registry:
            return False

        return inference_engine.is_ready(module_name)

    def get_model(self, module_name):

        if module_name not in self.registry:
            return None

        adapter = inference_engine.get_adapter(
            module_name
        )

        return adapter.model

    def load_model(self, module_name, filename):

        if module_name not in self.registry:
            raise ValueError(
                f"Unsupported module: {module_name}"
            )

        if filename not in self.get_model_files(module_name):
            raise FileNotFoundError(
                f"Model file not found: {filename}"
            )

        folder = self.registry[module_name]["folder"]

        model_path = (
            MODELS_DIR / folder / filename
        )

        return inference_engine.load_model(
            module_name,
            model_path
        )



    def auto_load_models(self):

        report = []

        for name in (
            "Detection",
            "Classification",
            "Segmentation"
        ):

            files = self.get_model_files(name)

            if "best.pt" not in files:

                report.append({
                    "module": name,
                    "status": "pending",
                    "message": "best.pt not found"
                })

                continue

            try:

                if not self.is_ready(name):
                    self.load_model(name, "best.pt")

                ready = self.is_ready(name)

                report.append({
                    "module": name,
                    "status": "ready" if ready else "error",
                    "filename": "best.pt"
                })

            except Exception as exc:

                report.append({
                    "module": name,
                    "status": "error",
                    "message": str(exc)
                })

        return report


model_manager = ModelManager()
