
import json
import sys
import uuid
from io import BytesIO
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from PIL import Image


BASE_URL = "http://127.0.0.1:8000"

MODULES = [
    "Detection",
    "Classification",
    "Segmentation",
    "Auto Annotation"
]

test_results = []


def request_api(path, data=None, headers=None):

    request = Request(
        BASE_URL + path,
        data=data,
        headers=headers or {}
    )

    try:
        with urlopen(request, timeout=60) as response:
            return (
                response.status,
                json.loads(response.read())
            )

    except HTTPError as error:
        return (
            error.code,
            json.loads(error.read())
        )


def create_image(image_format="PNG"):

    buffer = BytesIO()

    image = Image.new(
        "RGB",
        (640, 640),
        color=(220, 180, 200)
    )

    image.save(
        buffer,
        format=image_format
    )

    image.close()

    return buffer.getvalue()


def analyze(
    image_bytes,
    module="Detection",
    confidence=0.20,
    iou=0.30,
    filename="test_image.png",
    include_file=True
):

    boundary = uuid.uuid4().hex
    body = bytearray()

    fields = {
        "module": module,
        "confidence": str(confidence),
        "iou": str(iou)
    }

    for name, value in fields.items():

        body.extend(
            f"--{boundary}\r\n".encode()
        )

        body.extend(
            (
                f'Content-Disposition: form-data; '
                f'name="{name}"\r\n\r\n'
            ).encode()
        )

        body.extend(
            f"{value}\r\n".encode()
        )

    if include_file:

        body.extend(
            f"--{boundary}\r\n".encode()
        )

        body.extend(
            (
                f'Content-Disposition: form-data; '
                f'name="file"; '
                f'filename="{filename}"\r\n'
            ).encode()
        )

        body.extend(
            b"Content-Type: application/octet-stream\r\n\r\n"
        )

        body.extend(image_bytes)
        body.extend(b"\r\n")

    body.extend(
        f"--{boundary}--\r\n".encode()
    )

    return request_api(
        "/api/analyze",
        data=bytes(body),
        headers={
            "Content-Type": (
                f"multipart/form-data; boundary={boundary}"
            )
        }
    )


def run_test(
    name,
    action,
    expected_status,
    validator=None
):

    try:

        status, response = action()

        passed = (
            status == expected_status
        )

        if passed and validator:
            passed = bool(
                validator(response)
            )

        detail = (
            f"HTTP {status} "
            f"(expected {expected_status})"
        )

        if not passed:
            detail += (
                f" | Response: {response}"
            )

    except Exception as error:

        passed = False
        detail = str(error)

    test_results.append({
        "name": name,
        "passed": passed,
        "detail": detail
    })

    label = "PASS" if passed else "FAIL"

    print(
        f"[{label}] {name} - {detail}"
    )


def valid_pending_response(response, module):

    return (
        response.get("status") == "image_received"
        and response.get("inference_status") == "model_pending"
        and response.get("module") == module
        and response.get("model_ready") is False
        and response.get("results") is None
        and response.get("image", {}).get("width") == 640
        and response.get("image", {}).get("height") == 640
        and response.get("settings", {}).get("confidence") == 0.20
        and response.get("settings", {}).get("iou") == 0.30
    )


def main():

    print("=" * 65)
    print("HEMAVISION AI - INFERENCE PIPELINE TEST")
    print("=" * 65)
    print()

    valid_image = create_image()

    run_test(
        "01 - API Version",
        lambda: request_api("/"),
        200,
        lambda r: r.get("version") == "0.3.0"
    )

    run_test(
        "02 - Backend Health",
        lambda: request_api("/api/health"),
        200,
        lambda r: (
            r.get("status") == "healthy"
            and r.get("backend") == "online"
        )
    )

    run_test(
        "03 - Model Registry",
        lambda: request_api("/api/models"),
        200,
        lambda r: (
            len(r.get("models", [])) == 4
            and {
                m.get("name")
                for m in r["models"]
            } == set(MODULES)
            and all(
                m.get("ready") is False
                and "loaded_model" in m
                and "files_found" in m
                and "file_count" in m
                for m in r["models"]
            )
        )
    )

    for index, module in enumerate(
        MODULES,
        start=4
    ):

        run_test(
            f"{index:02d} - {module}",
            lambda m=module: analyze(
                valid_image,
                module=m
            ),
            200,
            lambda r, m=module: (
                valid_pending_response(r, m)
            )
        )

    run_test(
        "08 - Invalid Module",
        lambda: analyze(
            valid_image,
            module="Unknown"
        ),
        400
    )

    run_test(
        "09 - Invalid Confidence",
        lambda: analyze(
            valid_image,
            confidence=1.5
        ),
        400
    )

    run_test(
        "10 - Invalid IoU",
        lambda: analyze(
            valid_image,
            iou=-0.5
        ),
        400
    )

    run_test(
        "11 - Empty Image",
        lambda: analyze(b""),
        400
    )

    run_test(
        "12 - Corrupted Image",
        lambda: analyze(
            b"This is not an image"
        ),
        400
    )

    run_test(
        "13 - Unsupported Format",
        lambda: analyze(
            create_image("BMP"),
            filename="test.bmp"
        ),
        415
    )

    run_test(
        "14 - Oversized File",
        lambda: analyze(
            b"x" * (20 * 1024 * 1024 + 1)
        ),
        413
    )

    run_test(
        "15 - Missing Image",
        lambda: analyze(
            b"",
            include_file=False
        ),
        422
    )

    passed = sum(
        result["passed"]
        for result in test_results
    )

    total = len(test_results)
    failed = total - passed

    print()
    print("=" * 65)
    print("TEST SUMMARY")
    print("=" * 65)

    print(f"Total Tests : {total}")
    print(f"Passed      : {passed}")
    print(f"Failed      : {failed}")
    print(f"Pass Rate   : {passed / total * 100:.2f}%")

    print()

    if failed == 0:
        print("ALL PIPELINE TESTS PASSED")
    else:
        print("SOME TESTS FAILED")

    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
