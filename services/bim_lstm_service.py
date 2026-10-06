"""LSTM BIM sign classifier (bimsigner-style).

Loads models/bim_action.h5 trained with scripts/train_bim_lstm.py.
ACTIONS order is stored alongside the model in models/bim_actions.json.
"""

from __future__ import print_function

import json
import os
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MODEL = ROOT / "models" / "bim_action.h5"
DEFAULT_ACTIONS = ROOT / "models" / "bim_actions.json"

# Fallback vocabulary aligned with common bimsigner demo signs + our BIM set.
# Must match Andersonnn7788/bimsigner backend ACTIONS order.
FALLBACK_ACTIONS = [
    "Idle",
    "Hai",
    "Saya",
    "Encik",
    "Puan",
    "Tolong",
    "Terima Kasih",
    "Nama",
    "Nombor",
    "Tunggu",
    "Mana",
    "Borang",
    "Renew",
]

# Gloss id used by our translation layer.
GLOSS_FOR_ACTION = {
    "Idle": "",
    "Hai": "hello",
    "Saya": "i",
    "Tolong": "help",
    "Terima Kasih": "thank_you",
    "Nama": "name",
    "Mana": "where",
    "Ya": "yes",
    "Tidak": "no",
    "Maaf": "sorry",
    "Rumah": "home",
    "Hospital": "hospital",
    "Sekolah": "school",
    "Awak": "you",
    "Apa": "what",
    "Makan": "food",
    "Air": "water",
    "Keluarga": "family",
    "Encik": "sir",
    "Puan": "madam",
    "Tunggu": "wait",
    "Nombor": "number",
    "Borang": "form",
    "Renew": "renew",
}

_model = None
_actions = None
_error = None


def _model_path():
    return Path(os.environ.get("BIM_LSTM_MODEL", str(DEFAULT_MODEL)))


def _actions_path():
    return Path(os.environ.get("BIM_LSTM_ACTIONS", str(DEFAULT_ACTIONS)))


def load_actions():
    path = _actions_path()
    if path.is_file():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, list) and data:
                return [str(x) for x in data]
        except Exception:
            pass
    return list(FALLBACK_ACTIONS)


def enabled():
    """The LSTM covers a handful of bimsigner words and is opt-in (BIM_LSTM_ENABLED=1)."""
    return os.environ.get("BIM_LSTM_ENABLED", "").strip().lower() in {"1", "true", "yes", "on"}


def load_model():
    global _model, _actions, _error
    if _model is not None:
        return _model
    if not enabled():
        _error = "BIM LSTM is off. Set BIM_LSTM_ENABLED=1 to use it."
        return None
    path = _model_path()
    if not path.is_file():
        _error = "Missing {0}. Run scripts/train_bim_lstm.py first.".format(path)
        return None
    try:
        import tensorflow as tf

        _model = tf.keras.models.load_model(str(path))
        _actions = load_actions()
        _error = None
        print("BIM LSTM loaded: {0} ({1} classes)".format(path, len(_actions)), flush=True)
        return _model
    except Exception as err:
        _error = str(err)
        _model = None
        print("BIM LSTM load failed: {0}".format(err), flush=True)
        return None


def is_loaded():
    return load_model() is not None


def status():
    ready = is_loaded()
    return {
        "engine": "bim-lstm",
        "socket": "/api/bim-detect",
        "modelLoaded": ready,
        "modelPath": str(_model_path()),
        "actions": load_actions() if ready else [],
        "detail": None if ready else _error,
        "sequence": 30,
        "features": 1662,
    }


def predict(landmarks):
    """Predict sign from 30 frames of 1662-dim landmark vectors.

    landmarks: list[list[float]] length 30, each 1662 floats.
    Returns (action_name, confidence, action_index, confidences).
    """
    model = load_model()
    if model is None:
        raise RuntimeError(_error or "Model not loaded")
    actions = _actions or load_actions()
    sequence = np.array(landmarks, dtype=np.float32).reshape(1, 30, 1662)
    sequence[:, :, 132:1536] = 0.0
    prediction = model.predict(sequence, verbose=0)[0]
    action_index = int(np.argmax(prediction))
    confidence = float(prediction[action_index])
    confidences = [float(p) for p in prediction]
    return actions[action_index], confidence, action_index, confidences


def gloss_id_for(action):
    return GLOSS_FOR_ACTION.get(action, str(action or "").lower().replace(" ", "_"))
