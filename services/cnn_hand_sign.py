"""CNN sign-to-text predictor (MediaPipe crop + Keras), from youtu.be/ccNBdV9ppuA."""

from __future__ import print_function

import json
import os
import threading

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(ROOT, "models", "cnn_sign_model.h5")
LABELS_PATH = os.path.join(ROOT, "models", "cnn_sign_labels.json")
IMAGE_SIZE = 224

_lock = threading.Lock()
_cached = None
_hands = None


def _load_hands():
    global _hands
    if _hands is not None:
        return _hands
    import mediapipe as mp

    _hands = mp.solutions.hands.Hands(
        static_image_mode=False,
        max_num_hands=1,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5,
    )
    return _hands


class CnnHandModel(object):
    def __init__(self, model=None, labels=None, error=""):
        self.model = model
        self.labels = labels or []
        self.error = error

    def ready(self):
        return self.model is not None and bool(self.labels)


def load_model(force=False):
    global _cached
    with _lock:
        if _cached is not None and not force:
            return _cached
        if not os.path.isfile(MODEL_PATH):
            _cached = CnnHandModel(error="Train cnn_sign_translator/train_model.py first.")
            return _cached
        try:
            from tensorflow.keras.models import load_model as keras_load

            model = keras_load(MODEL_PATH, compile=False)
            labels = []
            if os.path.isfile(LABELS_PATH):
                with open(LABELS_PATH, "r", encoding="utf-8") as handle:
                    payload = json.load(handle)
                labels = list(payload.get("labels") or [])
            if not labels:
                # Fallback A–Z if labels file missing.
                labels = [chr(c) for c in range(ord("A"), ord("Z") + 1)]
            _cached = CnnHandModel(model=model, labels=labels)
        except Exception as exc:
            _cached = CnnHandModel(error="CNN model failed to load: " + type(exc).__name__)
        return _cached


def detect_and_crop_hand(frame_bgr, hands=None):
    """Return (crop_bgr, box_dict) or (None, None). Uses a square padded crop."""
    import cv2

    detector = hands or _load_hands()
    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    with _lock:
        result = detector.process(rgb)
    if not result.multi_hand_landmarks:
        return None, None
    height, width = frame_bgr.shape[:2]
    pts = result.multi_hand_landmarks[0].landmark
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    x1 = max(0, int(min(xs) * width) - 20)
    y1 = max(0, int(min(ys) * height) - 20)
    x2 = min(width, int(max(xs) * width) + 20)
    y2 = min(height, int(max(ys) * height) + 20)
    if x2 - x1 < 8 or y2 - y1 < 8:
        return None, None
    side = max(x2 - x1, y2 - y1)
    cx = (x1 + x2) // 2
    cy = (y1 + y2) // 2
    half = side // 2
    sx1 = max(0, cx - half)
    sy1 = max(0, cy - half)
    sx2 = min(width, cx + half)
    sy2 = min(height, cy + half)
    crop = frame_bgr[sy1:sy2, sx1:sx2]
    box = {"x1": sx1, "y1": sy1, "x2": sx2, "y2": sy2}
    return crop, box


def _square_pad(image_bgr):
    import cv2

    height, width = image_bgr.shape[:2]
    side = max(height, width)
    canvas = np.zeros((side, side, 3), dtype=image_bgr.dtype)
    y0 = (side - height) // 2
    x0 = (side - width) // 2
    canvas[y0 : y0 + height, x0 : x0 + width] = image_bgr
    return canvas


def process_frame(crop_bgr):
    import cv2

    # ImageDataGenerator trains on RGB; OpenCV frames are BGR.
    # Square-pad before resize so finger proportions stay intact.
    image = _square_pad(crop_bgr)
    image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    image = cv2.resize(image, (IMAGE_SIZE, IMAGE_SIZE))
    image = image.astype("float32") / 255.0
    return np.expand_dims(image, axis=0)


def predict_crop(crop_bgr, box=None):
    model = load_model()
    if not model.ready():
        return {"no_hands": True, "message": model.error or "CNN model not ready."}
    if crop_bgr is None:
        return {"no_hands": True, "sign": None, "label": "No hand detected"}
    batch = process_frame(crop_bgr)
    with _lock:
        probs = model.model.predict(batch, verbose=0)[0]
    order = np.argsort(probs)[::-1]
    index = int(order[0])
    confidence = float(probs[index])
    second = float(probs[order[1]]) if len(order) > 1 else 0.0
    margin = confidence - second
    if index < 0 or index >= len(model.labels):
        return {
            "no_hands": False,
            "sign": None,
            "label": "Unknown",
            "confidence": confidence,
            "margin": margin,
            "box": box,
        }
    label = str(model.labels[index])
    return {
        "no_hands": False,
        "sign": label,
        "label": label,
        "confidence": confidence,
        "margin": margin,
        "box": box,
    }


def predict_frame(frame_bgr, hands=None):
    """Return dict {sign,label,confidence,box} or no-hands payload."""
    model = load_model()
    if not model.ready():
        return {"no_hands": True, "message": model.error or "CNN model not ready."}
    crop, box = detect_and_crop_hand(frame_bgr, hands=hands)
    return predict_crop(crop, box)


def status():
    model = load_model()
    return {
        "loaded": model.ready(),
        "socket": "/api/cnn-detect",
        "predict": "/api/cnn-predict",
        "modelPath": MODEL_PATH,
        "labels": model.labels,
        "detail": None if model.ready() else model.error,
        "tutorial": "https://youtu.be/ccNBdV9ppuA",
    }
