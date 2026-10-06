"""ASL fingerspelling from a short sequence of hand landmarks.

The weights are the pretrained alphabet LSTM shipped by signspell
(MIT, Copyright 2026 Sundar). The browser already finds the hand, so this
module only runs the classifier: 30 frames, right hand, 21 raw x/y/z points.
"""

import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = ROOT / "models" / "asl_alphabet.h5"
ACTIONS = [
    "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
    "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
]
SEQUENCE = 30
KEYPOINTS = 21 * 3

_lock = threading.Lock()
_cached = None


class AslAlphabetModel:
    name = "asl-alphabet"
    raw_landmarks = True
    sequence = SEQUENCE

    def __init__(self, keras_model=None, error=""):
        self._model = keras_model
        self.error = error

    def ready(self):
        return self._model is not None

    def predict(self, window):
        if self._model is None or len(window) != SEQUENCE:
            return None
        import numpy as np

        batch = np.asarray(window, dtype="float32")
        if batch.shape != (SEQUENCE, KEYPOINTS):
            return None
        with _lock:
            probs = self._model.predict(batch[None, ...], verbose=0)[0]
        index = int(np.argmax(probs))
        if index < 0 or index >= len(ACTIONS):
            return None
        return {
            "sign": ACTIONS[index],
            "label": ACTIONS[index],
            "confidence": float(probs[index]),
        }


def load_asl_model():
    """Load the bundled weights once. A missing dependency leaves the model off."""
    global _cached
    if _cached is not None:
        return _cached
    if not MODEL_PATH.is_file():
        _cached = AslAlphabetModel(error="ASL model file is missing.")
        return _cached
    try:
        from tensorflow.keras.models import load_model
    except ImportError:
        _cached = AslAlphabetModel(error="Install tensorflow to enable ASL letters.")
        return _cached
    try:
        keras_model = load_model(MODEL_PATH, compile=False)
    except Exception as exc:
        _cached = AslAlphabetModel(error="ASL model did not load: " + type(exc).__name__)
        return _cached
    _cached = AslAlphabetModel(keras_model=keras_model)
    return _cached
