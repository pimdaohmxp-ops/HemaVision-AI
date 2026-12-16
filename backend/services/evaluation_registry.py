
import json
import logging
import math
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent.parent
EVALUATION_DIR = BASE_DIR / "evaluation"

MAX_REPORT_SIZE = 10 * 1024 * 1024

MODULE_FOLDERS = {
    "Detection": "detection",
    "Classification": "classification",
    "Segmentation": "segmentation",
    "Auto Annotation": "annotation",
}

METRIC_KEYS = {
    "accuracy",
    "precision",
    "recall",
    "f1_score",
    "macro_precision",
    "macro_recall",
    "macro_f1",
    "weighted_f1",
    "map50",
    "map50_95",
    "box_map50",
    "box_map50_95",
    "mask_map50",
    "mask_map50_95",
    "mean_iou",
    "acceptance_rate",
    "correction_rate",
    "rejection_rate",
    "inference_time_ms",
}


def is_number(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


def validate_report(
    report: Any,
    expected_module: str,
) -> None:

    if not isinstance(report, dict):
        raise ValueError("Report must be a JSON object.")

    required_fields = [
        "schema_version",
        "report_id",
        "module",
        "data_source",
        "evaluation_date",
        "model",
        "dataset",
        "protocol",
        "metrics",
        "class_performance",
        "confusion_matrix",
        "training_history",
        "curves",
        "source_files",
        "notes",
    ]

    for field in required_fields:
        if field not in report:
            raise ValueError(
                f"Missing required field: {field}"
            )

    if report["schema_version"] != "1.0":
        raise ValueError("Unsupported schema version.")

    if report["module"] != expected_module:
        raise ValueError("Module does not match folder.")

    if report["data_source"] != "real":
        raise ValueError(
            "Only real reports are allowed in the registry."
        )

    if (
        not isinstance(report["report_id"], str)
        or not report["report_id"].strip()
    ):
        raise ValueError("Invalid report ID.")

    for field in ["model", "dataset", "protocol", "metrics"]:
        if not isinstance(report[field], dict):
            raise ValueError(f"{field} must be an object.")

    for field in [
        "class_performance",
        "training_history",
        "curves",
        "source_files",
        "notes",
    ]:
        if not isinstance(report[field], list):
            raise ValueError(f"{field} must be a list.")

    model = report["model"]

    for field in [
        "model_id",
        "model_name",
        "architecture",
        "version",
    ]:
        if (
            not isinstance(model.get(field), str)
            or not model[field].strip()
        ):
            raise ValueError(f"Invalid model field: {field}")

    dataset = report["dataset"]
    class_names = dataset.get("class_names")

    if (
        not isinstance(class_names, list)
        or not class_names
        or not all(
            isinstance(name, str) and name.strip()
            for name in class_names
        )
    ):
        raise ValueError("Invalid dataset class names.")

    if len(class_names) != len(set(class_names)):
        raise ValueError("Duplicate dataset class names.")

    protocol = report["protocol"]

    if protocol.get("dataset_split") not in {
        "train",
        "validation",
        "test",
        "external_test",
    }:
        raise ValueError("Invalid evaluation dataset split.")

    for key, value in report["metrics"].items():

        if key not in METRIC_KEYS:
            raise ValueError(f"Unknown metric: {key}")

        if value is None:
            continue

        if not is_number(value):
            raise ValueError(f"Invalid metric: {key}")

        if key == "inference_time_ms":
            if value < 0:
                raise ValueError(
                    "Inference time cannot be negative."
                )
        elif not 0 <= value <= 1:
            raise ValueError(
                f"{key} must be between 0 and 1."
            )

    matrix_data = report["confusion_matrix"]

    if matrix_data is not None:

        if not isinstance(matrix_data, dict):
            raise ValueError("Invalid confusion matrix.")

        labels = matrix_data.get("labels")
        matrix = matrix_data.get("matrix")
        normalized = matrix_data.get("normalized")

        if (
            not isinstance(labels, list)
            or not labels
            or not all(
                isinstance(label, str)
                for label in labels
            )
        ):
            raise ValueError("Invalid matrix labels.")

        if len(labels) != len(set(labels)):
            raise ValueError("Duplicate matrix labels.")

        if not isinstance(normalized, bool):
            raise ValueError("Invalid normalization flag.")

        if matrix_data.get("orientation") not in {
            "actual_rows",
            "predicted_rows",
        }:
            raise ValueError("Invalid matrix orientation.")

        n = len(labels)

        if not isinstance(matrix, list) or len(matrix) != n:
            raise ValueError("Invalid matrix row count.")

        for row in matrix:

            if not isinstance(row, list) or len(row) != n:
                raise ValueError(
                    "Confusion matrix must be square."
                )

            for value in row:

                if not is_number(value) or value < 0:
                    raise ValueError("Invalid matrix value.")

                if normalized and value > 1:
                    raise ValueError(
                        "Normalized values must be 0–1."
                    )

                if not normalized and int(value) != value:
                    raise ValueError(
                        "Matrix counts must be integers."
                    )


def reject_nonfinite(value: str):
    raise ValueError(f"Invalid JSON constant: {value}")


def read_report(
    file_path: Path,
    expected_module: str,
) -> dict:

    with file_path.open("rb") as file:
        content = file.read(MAX_REPORT_SIZE + 1)

    if len(content) > MAX_REPORT_SIZE:
        raise ValueError("Report exceeds maximum file size.")

    report = json.loads(
        content.decode("utf-8-sig"),
        parse_constant=reject_nonfinite,
    )

    validate_report(report, expected_module)

    return report


def get_evaluation_reports(
    module: str | None = None,
) -> dict:

    if module is not None and module not in MODULE_FOLDERS:
        raise ValueError(f"Unsupported module: {module}")

    reports = []
    errors = []
    seen_ids = set()

    for module_name, folder_name in MODULE_FOLDERS.items():

        if module is not None and module_name != module:
            continue

        folder = EVALUATION_DIR / folder_name

        if not folder.is_dir():
            continue

        for file_path in sorted(folder.glob("*.json")):

            try:

                if not file_path.is_file():
                    continue

                if file_path.is_symlink():
                    raise ValueError(
                        "Symbolic links are not allowed."
                    )

                report = read_report(
                    file_path,
                    module_name,
                )

                report_id = report["report_id"]

                if report_id in seen_ids:
                    raise ValueError("Duplicate report ID.")

                seen_ids.add(report_id)
                reports.append(report)

            except (
                OSError,
                ValueError,
                UnicodeError,
                OverflowError,
            ) as exc:

                logger.warning(
                    "Evaluation report rejected: %s — %s",
                    file_path.name,
                    exc,
                )

                errors.append({
                    "module": module_name,
                    "file": file_path.name,
                    "error": str(exc),
                })

    return {
        "reports": reports,
        "total_reports": len(reports),
        "invalid_reports": len(errors),
        "errors": errors,
    }


def get_evaluation_status() -> dict:

    registry = get_evaluation_reports()

    modules = []

    for module_name, folder_name in MODULE_FOLDERS.items():

        folder = EVALUATION_DIR / folder_name

        module_reports = [
            report
            for report in registry["reports"]
            if report["module"] == module_name
        ]

        file_count = (
            sum(
                1 for path in folder.glob("*.json")
                if path.is_file()
            )
            if folder.is_dir()
            else 0
        )

        modules.append({
            "module": module_name,
            "files_found": file_count,
            "valid_reports": len(module_reports),
            "status": (
                "available"
                if module_reports
                else "invalid_reports"
                if file_count > 0
                else "awaiting_data"
            ),
        })

    return {
        "modules": modules,
        "total_reports": registry["total_reports"],
        "invalid_reports": registry["invalid_reports"],
    }
