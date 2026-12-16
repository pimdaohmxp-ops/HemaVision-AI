from services.image_preview import create_image_preview
from contextlib import asynccontextmanager
from services.evaluation_import import (
    import_evaluation_report,
)

from services.evaluation_registry import (
    MAX_REPORT_SIZE,
)
from services.evaluation_registry import (
    get_evaluation_reports,
    get_evaluation_status,
)
import logging

from fastapi import (
    FastAPI,
    UploadFile,
    File,
    Form,
    HTTPException
)

from fastapi.middleware.cors import CORSMiddleware

from services.model_manager import model_manager
from services.inference_engine import inference_engine

from services.image_service import (
    inspect_image,
    load_image,
    MAX_FILE_SIZE
)


logger = logging.getLogger("uvicorn.error")



@asynccontextmanager
async def lifespan(app: FastAPI):

    logger.info("Loading HemaVision AI models...")

    report = model_manager.auto_load_models()

    for item in report:

        if item["status"] == "error":
            logger.error("Model startup: %s", item)

        elif item["status"] == "pending":
            logger.warning("Model startup: %s", item)

        else:
            logger.info("Model startup: %s", item)

    logger.info("Model initialization completed")

    yield


app = FastAPI(
    lifespan=lifespan,
    title="HemaVision AI API",
    description="Blood Cell Analysis Research Platform",
    version="0.3.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def root():

    return {
        "name": "HemaVision AI",
        "version": "0.3.0",
        "status": "running"
    }


@app.get("/api/health")
def health_check():

    return {
        "status": "healthy",
        "backend": "online"
    }


@app.get("/api/models")
def get_models():

    return {
        "models": model_manager.get_model_status()
    }


@app.post("/api/analyze")
def analyze_image(
    file: UploadFile = File(...),
    module: str = Form("Detection"),
    confidence: float = Form(0.20),
    iou: float = Form(0.30)
):

    allowed_modules = (
        inference_engine.get_supported_modules()
    )

    if module not in allowed_modules:
        raise HTTPException(
            status_code=400,
            detail="Invalid analysis module"
        )

    if not 0 <= confidence <= 1:
        raise HTTPException(
            status_code=400,
            detail="Confidence must be between 0 and 1"
        )

    if not 0 <= iou <= 1:
        raise HTTPException(
            status_code=400,
            detail="IoU must be between 0 and 1"
        )

    file_bytes = file.file.read(
        MAX_FILE_SIZE + 1
    )

    image_info = inspect_image(
        file_bytes,
        file.filename or "unknown"
    )

    image = load_image(file_bytes)

    try:

        analysis = inference_engine.analyze(
            module_name=module,
            image=image,
            confidence=confidence,
            iou=iou
        )

    except Exception:

        logger.exception(
            "AI inference failed for module %s",
            module
        )

        raise HTTPException(
            status_code=500,
            detail="AI analysis failed"
        )

    finally:

        image.close()

    response_status = (
        "image_received"
        if analysis["status"] == "model_pending"
        else analysis["status"]
    )

    return {
        "status": response_status,
        "inference_status": analysis["status"],
        "module": module,
        "model_ready": analysis["model_ready"],
        "message": analysis["message"],

        "settings": {
            "confidence": confidence,
            "iou": iou
        },

        "image": image_info,

        "results": analysis["results"]
    }
@app.get("/api/evaluation")
def evaluation_reports(module: str | None = None):

    try:
        return get_evaluation_reports(module)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )


@app.get("/api/evaluation/status")
def evaluation_status():
    return get_evaluation_status()

@app.post("/api/evaluation/import")
def import_evaluation(
    file: UploadFile = File(...),
):

    if not (
        file.filename
        and file.filename.lower().endswith(".json")
    ):
        raise HTTPException(
            status_code=415,
            detail="Only JSON files are supported.",
        )

    file_bytes = file.file.read(
        MAX_REPORT_SIZE + 1
    )

    if len(file_bytes) > MAX_REPORT_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Maximum file size is 10 MB.",
        )

    try:

        return import_evaluation_report(
            file_bytes
        )

    except FileExistsError as exc:

        raise HTTPException(
            status_code=409,
            detail=str(exc),
        )

    except ValueError as exc:

        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    except OSError as exc:

        raise HTTPException(
            status_code=500,
            detail="Unable to save evaluation report.",
        ) from exc


@app.post("/api/preview")
def preview_image(
    file: UploadFile = File(...)
):

    file_bytes = file.file.read(MAX_FILE_SIZE + 1)

    image_info = inspect_image(
        file_bytes,
        file.filename or "unknown"
    )

    image = load_image(file_bytes)

    try:
        preview = create_image_preview(
            image,
            max_size=1600
        )

        return {
            "status": "success",
            "image": image_info,
            "preview": preview
        }

    finally:
        image.close()
