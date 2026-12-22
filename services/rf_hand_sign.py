"""Random-Forest hand-sign classifier (MediaPipe landmarks → letter).

Trained with rf_sign_detector/ following the Computer Vision Engineer tutorial.
"""

from __future__ import print_function

import os
import pickle
import threading

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(ROOT, "models", "rf_hand_signs.p")

_lock = threading.Lock()
_cached = None


def landmark_features_from_hand(hand_landmarks):
    xs = [p.x for p in hand_landmarks.landmark]
    ys = [p.y for p in hand_landmarks.landmark]
    min_x, min_y = min(xs), min(ys)
    features = []
    for x, y in zip(xs, ys):
        features.append(x - min_x)
        features.append(y - min_y)
    return features, xs, ys


def features_from_flat_xy(points):
    """points: iterable of (x, y) length 21."""
    xs = [float(p[0]) for p in points]
    ys = [float(p[1]) for p in points]
    min_x, min_y = min(xs), min(ys)
    features = []
    for x, y in zip(xs, ys):
        features.append(x - min_x)
        features.append(y - min_y)
    return features


class RfHandModel(object):
    def __init__(self, model=None, labels=None, accuracy=None, error=""):
        self.model = model
        self.labels = labels or []
        self.accuracy = accuracy
        self.error = error

    def ready(self):
        return self.model is not None

    def predict(self, features):
        if self.model is None:
            return None
        vector = np.asarray(features, dtype=np.float32)
        if vector.ndim != 1 or vector.shape[0] != 42:
            return None
        label = str(self.model.predict([vector])[0])
        confidence = 1.0
        if hasattr(self.model, "predict_proba"):
            probs = self.model.predict_proba([vector])[0]
            confidence = float(np.max(probs))
        return {"sign": label, "label": label, "confidence": confidence}


def load_model(force=False):
    global _cached
    with _lock:
        if _cached is not None and not force:
            return _cached
        if not os.path.isfile(MODEL_PATH):
            _cached = RfHandModel(error="Train rf_sign_detector first (models/rf_hand_signs.p missing).")
            return _cached
        try:
            with open(MODEL_PATH, "rb") as handle:
                payload = pickle.load(handle)
            model = payload.get("model")
            labels = payload.get("labels") or []
            accuracy = payload.get("accuracy")
            _cached = RfHandModel(model=model, labels=list(labels), accuracy=accuracy)
        except Exception as exc:
            _cached = RfHandModel(error="RF model failed to load: " + type(exc).__name__)
        return _cached


def status():
    model = load_model()
    return {
        "loaded": model.ready(),
        "socket": "/api/rf-detect",
        "modelPath": MODEL_PATH,
        "labels": model.labels,
        "accuracy": model.accuracy,
        "detail": None if model.ready() else model.error,
        "tutorial": "https://youtu.be/MJCSjXepaAM",
    }
