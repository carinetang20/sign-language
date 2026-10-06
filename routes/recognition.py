"""Recognition route: camera image in, simplified prediction out."""

import itertools
import threading
import time

from config.roboflow import BIM_SIGNS, load_settings, public_status
from services.roboflow_service import (
    RoboflowError,
    infer_image,
    label_for,
    looks_like_image,
    log_safe,
    user_message,
)
from services.translation_service import translations_for, translate_text

_demo_cycle = itertools.cycle(("hello", "thank_you", "yes", "help"))
_demo_lock = threading.Lock()


def failure(code, confidence=None):
    payload = {
        "success": False,
        "prediction": None,
        "message": user_message(code),
        "code": code,
    }
    if confidence is not None:
        payload["confidence"] = round(float(confidence), 4)
    return payload


def _success(class_name, confidence, language, demo=False, latency_ms=None):
    known = class_name in BIM_SIGNS
    label = label_for(class_name)
    gloss = translations_for(class_name) if known else None
    translated = translate_text(label, language, class_name if known else None)
    payload = {
        "success": True,
        "prediction": class_name,
        "confidence": round(float(confidence), 4),
        "label": label,
        "knownVocabulary": known,
        "demo": demo,
        "language": language,
        "translatedText": translated,
        "translations": gloss,
    }
    if latency_ms is not None:
        payload["latencyMs"] = round(float(latency_ms), 1)
    if demo:
        payload["message"] = (
            "Demo Mode. This sample prediction did not come from the Roboflow model."
        )
    elif not known:
        payload["message"] = (
            "This class is not in the built-in BIM glossary, so it was not translated."
        )
    return payload


def _demo_prediction():
    with _demo_lock:
        return next(_demo_cycle)


def parse_upload(body, content_type):
    """Pull the image blob and optional language field from the browser request."""
    content_type = content_type or ""
    if content_type.lower().startswith("image/"):
        return body, "en"
    if "multipart/form-data" not in content_type.lower() or not body:
        return None, "en"

    marker = "boundary="
    lower = content_type.lower()
    index = lower.find(marker)
    if index < 0:
        return None, "en"
    boundary = content_type[index + len(marker):].split(";", 1)[0].strip().strip('"')
    if not boundary:
        return None, "en"

    delimiter = b"--" + boundary.encode("utf-8", "ignore")
    image = None
    language = "en"
    for part in body.split(delimiter):
        if b"Content-Disposition" not in part and b"content-disposition" not in part.lower():
            continue
        header_blob, sep, data = part.partition(b"\r\n\r\n")
        if not sep:
            continue
        if data.endswith(b"\r\n"):
            data = data[:-2]
        header = header_blob.decode("utf-8", "replace")
        # Only the Content-Disposition line names the field. Other part headers
        # (Content-Type, Content-Length) follow it on their own lines, and some
        # clients such as OkHttp put the name last on that line.
        disposition = ""
        for line in header.splitlines():
            if line.lower().startswith("content-disposition"):
                disposition = line
                break
        name = ""
        for token in disposition.split(";"):
            token = token.strip()
            if token.lower().startswith("name="):
                name = token.split("=", 1)[1].strip().strip('"')
        if name == "image" and data:
            image = data
        elif name == "language" and data:
            language = data.decode("utf-8", "replace").strip() or "en"
    return image, language


def recognize(image_bytes, language="en"):
    """Return (http_status, json_payload)."""
    if not looks_like_image(image_bytes):
        return 400, failure("invalid_image")

    settings = load_settings()
    if settings["demo_mode"]:
        sign_id = _demo_prediction()
        return 200, _success(sign_id, 0.94, language, demo=True)

    if not settings["api_key"] or not settings["model"] or not settings["version"]:
        return 503, failure("not_configured")

    started = time.perf_counter()
    try:
        class_name, confidence = infer_image(image_bytes, settings)
    except RoboflowError as err:
        log_safe("Roboflow recognition failed: {0}".format(err.code))
        status = 401 if err.code == "invalid_key" else 502
        if err.code == "model_missing":
            status = 404
        if err.code == "timeout":
            status = 504
        return status, failure(err.code)
    latency_ms = (time.perf_counter() - started) * 1000.0

    if not class_name:
        return 200, failure("no_sign")

    if confidence < settings["threshold"]:
        payload = failure("low_confidence", confidence)
        payload["latencyMs"] = round(latency_ms, 1)
        return 200, payload

    return 200, _success(
        class_name, confidence, language, demo=False, latency_ms=latency_ms
    )


def status():
    return 200, public_status()
