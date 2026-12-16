
import json
import math
import re
import os
import tempfile

from threading import RLock

from services.evaluation_registry import (
    EVALUATION_DIR,
    MODULE_FOLDERS,
    MAX_REPORT_SIZE,
    validate_report,
    get_evaluation_reports,
)

IMPORT_LOCK = RLock()


def reject_constant(value):
    raise ValueError(
        f"Invalid JSON constant: {value}"
    )


def validate_finite_values(value):

    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError(
                "Non-finite numbers are not allowed."
            )

    elif isinstance(value, dict):
        for item in value.values():
            validate_finite_values(item)

    elif isinstance(value, list):
        for item in value:
            validate_finite_values(item)


def import_evaluation_report(file_bytes: bytes):

    if not file_bytes:
        raise ValueError("The file is empty.")

    if len(file_bytes) > MAX_REPORT_SIZE:
        raise ValueError(
            "Evaluation report exceeds 10 MB."
        )

    try:
        report = json.loads(
            file_bytes.decode("utf-8-sig"),
            parse_constant=reject_constant,
        )

        validate_finite_values(report)

    except (
        UnicodeError,
        ValueError,
        RecursionError,
    ) as exc:

        raise ValueError(
            f"Invalid JSON report: {exc}"
        ) from exc

    if not isinstance(report, dict):
        raise ValueError(
            "The report must be a JSON object."
        )

    module = report.get("module")

    if (
        not isinstance(module, str)
        or module not in MODULE_FOLDERS
    ):
        raise ValueError(
            "Unsupported evaluation module."
        )

    validate_report(report, module)

    report_id = report["report_id"]

    if not re.fullmatch(
        r"[A-Za-z0-9_-]{1,100}",
        report_id,
    ):
        raise ValueError(
            "Report ID must contain only letters, "
            "numbers, underscores or hyphens."
        )

    folder = (
        EVALUATION_DIR /
        MODULE_FOLDERS[module]
    )

    folder.mkdir(
        parents=True,
        exist_ok=True,
    )

    if folder.is_symlink():
        raise ValueError(
            "Invalid evaluation directory."
        )

    destination = folder / f"{report_id}.json"

    with IMPORT_LOCK:

        registry = get_evaluation_reports()

        existing_ids = {
            item["report_id"]
            for item in registry["reports"]
        }

        if (
            report_id in existing_ids
            or os.path.lexists(destination)
        ):
            raise FileExistsError(
                f"Report ID already exists: {report_id}"
            )

        temp_path = None

        try:

            with tempfile.NamedTemporaryFile(
                mode="w",
                encoding="utf-8",
                dir=folder,
                suffix=".tmp",
                delete=False,
            ) as temp_file:

                temp_path = temp_file.name

                json.dump(
                    report,
                    temp_file,
                    ensure_ascii=False,
                    indent=2,
                    allow_nan=False,
                )

                temp_file.flush()

                os.fsync(temp_file.fileno())

            os.replace(
                temp_path,
                destination,
            )

        finally:

            if (
                temp_path
                and os.path.exists(temp_path)
            ):
                os.remove(temp_path)

    return {
        "status": "success",
        "message": (
            "Evaluation report imported successfully."
        ),
        "report_id": report_id,
        "module": module,
        "filename": destination.name,
        "report": report,
    }
