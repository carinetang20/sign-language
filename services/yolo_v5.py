"""Local YOLOv5 inference for live BIM sign translation.

Weights are loaded from models/yolov5_bim.pt after training
(scripts/train_yolov5_bim.py). This is the same live-camera pattern as the
common YOLOv5 sign-language tutorials: frame in, boxes + class out.
"""

from __future__ import print_function

import os
from pathlib import Path

import numpy as np

from config.roboflow import BIM_SIGNS
from services.roboflow_service import label_for, normalize_class

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_WEIGHTS = ROOT / "models" / "yolov5_bim.pt"
CONF_FLOOR = float(os.environ.get("YOLOV5_CONF", "0.45"))

_model = None
_backend = None
_error = None
_names = {}


def weights_path():
    raw = (os.environ.get("YOLOV5_WEIGHTS") or "").strip()
    if raw:
        return Path(raw)
    return DEFAULT_WEIGHTS


def status():
    load()
    return {
        "loaded": _model is not None,
        "backend": _backend,
        "weights": str(weights_path()) if weights_path().is_file() else None,
        "classes": len(_names) if _names else 0,
        "detail": None if _model is not None else _error,
    }


def load(force=False):
    global _model, _backend, _error, _names
    if _model is not None and not force:
        return _model
    path = weights_path()
    if not path.is_file():
        _model = None
        _backend = None
        _error = "Train YOLOv5 first: python3 scripts/train_yolov5_bim.py"
        return None
    try:
        from ultralytics import YOLO

        _model = YOLO(str(path))
        _backend = "ultralytics"
        _names = dict(getattr(_model, "names", {}) or {})
        _error = None
        return _model
    except Exception:
        pass
    try:
        import torch

        _model = torch.hub.load("ultralytics/yolov5", "custom", path=str(path), trust_repo=True)
        _model.conf = CONF_FLOOR
        _backend = "yolov5"
        raw_names = getattr(_model, "names", {}) or {}
        _names = dict(raw_names) if isinstance(raw_names, dict) else dict(enumerate(raw_names))
        _error = None
        return _model
    except Exception as exc:
        _model = None
        _backend = None
        _error = "Could not load YOLOv5 ({0}). Install: pip install ultralytics torch".format(
            type(exc).__name__
        )
        return None


def detect(frame_bgr, conf=None):
    """Return detections as dicts with sign, label, confidence, and normalized box."""
    model = load()
    if model is None or frame_bgr is None:
        return []
    threshold = CONF_FLOOR if conf is None else float(conf)
    h, w = frame_bgr.shape[:2]
    if h < 2 or w < 2:
        return []
    if _backend == "ultralytics":
        results = model.predict(frame_bgr, conf=threshold, verbose=False, imgsz=640)
        return _from_ultralytics(results, w, h)
    results = model(frame_bgr, size=640)
    return _from_hub(results, w, h, threshold)


def _from_ultralytics(results, width, height):
    out = []
    if not results:
        return out
    boxes = getattr(results[0], "boxes", None)
    if boxes is None:
        return out
    xyxy = boxes.xyxy.cpu().numpy() if hasattr(boxes.xyxy, "cpu") else np.asarray(boxes.xyxy)
    confs = boxes.conf.cpu().numpy() if hasattr(boxes.conf, "cpu") else np.asarray(boxes.conf)
    clss = boxes.cls.cpu().numpy() if hasattr(boxes.cls, "cpu") else np.asarray(boxes.cls)
    names = getattr(results[0], "names", _names) or _names
    for i in range(len(xyxy)):
        item = _pack(xyxy[i], float(confs[i]), int(clss[i]), names, width, height)
        if item:
            out.append(item)
    return sorted(out, key=lambda row: -row["confidence"])


def _from_hub(results, width, height, threshold):
    out = []
    names = getattr(results, "names", _names) or _names
    try:
        rows = results.xyxy[0].cpu().numpy()
    except Exception:
        return out
    for row in rows:
        conf = float(row[4])
        if conf < threshold:
            continue
        item = _pack(row[:4], conf, int(row[5]), names, width, height)
        if item:
            out.append(item)
    return sorted(out, key=lambda row: -row["confidence"])


def _pack(xyxy, confidence, class_id, names, width, height):
    raw = names.get(class_id, class_id) if isinstance(names, dict) else names[class_id]
    sign = normalize_class(raw)
    if not sign:
        return None
    x1, y1, x2, y2 = [float(v) for v in xyxy]
    bw = max(x2 - x1, 1.0)
    bh = max(y2 - y1, 1.0)
    return {
        "sign": sign,
        "label": BIM_SIGNS.get(sign) or label_for(sign) or sign.replace("_", " ").title(),
        "confidence": round(confidence, 4),
        "x": round(x1 / width, 4),
        "y": round(y1 / height, 4),
        "w": round(bw / width, 4),
        "h": round(bh / height, 4),
    }
