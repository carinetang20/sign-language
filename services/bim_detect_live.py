"""WebSocket BIM detection — MediaPipe Holistic + LSTM (bimsigner pipeline).

Per-class confidence floors, majority-vote smoothing and confused-pair
disambiguation. Predictions come from the model alone: nothing here biases the
result toward an expected word order.
"""

from __future__ import print_function

import base64
import json
import time
from collections import Counter, deque

import numpy as np

from services.bim_holistic import HolisticDetector
from services import bim_lstm_service
from services.signspeak_live import read_frame, write_frame
from services.translation_service import translate_text

_MIN_FRAMES = 12
_DETECTION_COOLDOWN = 0.55
_PREDICT_EVERY = 2
_DEFAULT_THRESHOLD = 0.70
_DEFAULT_SMOOTHING = (3, 3)
# Confidence needed before a single prediction counts as a vote.
_STRONG_CONFIDENCE = 0.85

_CLASS_CONFIDENCE = {
    "Idle": 0.50,
    "Puan": 0.80,
    "Mana": 0.80,
}

_CLASS_SMOOTHING = {
    "Puan": (5, 4),
}

_CONFUSED_PAIRS = [
    ({"Encik", "Puan"}, 0.20),
    ({"Tolong", "Renew"}, 0.20),
]


def _actions():
    return bim_lstm_service.load_actions()


def _disambiguate(sign, confidence, confidences, actions):
    if not confidences or len(confidences) < 2:
        return sign, confidence
    order = np.argsort(confidences)[::-1]
    top1 = actions[int(order[0])]
    top2 = actions[int(order[1])]
    gap = float(confidences[int(order[0])] - confidences[int(order[1])])
    for pair, min_gap in _CONFUSED_PAIRS:
        if {top1, top2} == pair and gap < min_gap:
            return "Idle", 0.0
    return sign, confidence


def _majority_vote(history, last_smoothed, actions):
    if len(history) < 2:
        return None
    idle_idx = actions.index("Idle") if "Idle" in actions else -1
    recent = history[-min(len(history), 5) :]
    counts = Counter(recent)
    if idle_idx >= 0:
        counts.pop(idle_idx, None)
    if not counts:
        return None
    top_idx, top_count = counts.most_common(1)[0]
    candidate = actions[top_idx]
    _window, min_votes = _CLASS_SMOOTHING.get(candidate, _DEFAULT_SMOOTHING)
    if top_count >= min_votes and candidate != last_smoothed:
        return candidate
    return None


def _extract(detector, jpeg_bytes, frame_buffer):
    keypoints, has_hands = detector.process_frame(jpeg_bytes)
    frame_buffer.append(keypoints)
    return has_hands


def _predict(frame_buffer, actions):
    buf_len = len(frame_buffer)
    if buf_len < _MIN_FRAMES:
        return None

    frames = list(frame_buffer)
    if buf_len < 30:
        pad = [np.zeros(1662, dtype=np.float32)] * (30 - buf_len)
        frames = pad + frames

    sign, confidence, action_index, confidences = bim_lstm_service.predict(
        np.array(frames, dtype=np.float32).reshape(30, 1662).tolist()
    )
    if buf_len < 30:
        scale = 0.8 + 0.2 * (buf_len / 30.0)
        confidence *= scale
        confidences = [c * scale for c in confidences]

    sign, confidence = _disambiguate(sign, confidence, confidences, actions)

    threshold = _CLASS_CONFIDENCE.get(sign, _DEFAULT_THRESHOLD)
    return {
        "sign": sign,
        "confidence": float(confidence),
        "action_index": int(action_index),
        "confidences": confidences,
        "passes_threshold": confidence >= threshold and sign != "Idle",
    }


def serve(rfile, sendall, language="en"):
    """Handle one upgraded WebSocket connection."""
    write_frame(sendall, 1, json.dumps({"type": "status", **bim_lstm_service.status()}))

    if not bim_lstm_service.is_loaded():
        write_frame(
            sendall,
            1,
            json.dumps(
                {
                    "type": "error",
                    "message": bim_lstm_service.status().get("detail")
                    or "BIM LSTM model is not loaded.",
                }
            ),
        )
        return

    actions = _actions()
    detector = HolisticDetector()
    frame_buffer = deque(maxlen=30)
    prediction_history = []
    last_smoothed = None
    last_detection_at = 0.0
    extract_count = 0
    last_result = {
        "sign": "Idle",
        "confidence": 0.0,
        "action_index": actions.index("Idle") if "Idle" in actions else 0,
        "confidences": [0.0] * len(actions),
        "passes_threshold": False,
        "no_hands": True,
    }

    try:
        while True:
            opcode, payload = read_frame(rfile)
            if opcode == 8:
                break
            if opcode != 1:
                continue
            try:
                msg = json.loads(payload.decode("utf-8"))
            except Exception:
                continue

            msg_type = msg.get("type")
            if msg_type == "reset":
                frame_buffer.clear()
                prediction_history[:] = []
                last_smoothed = None
                extract_count = 0
                write_frame(sendall, 1, json.dumps({"type": "reset_ack"}))
                continue

            if msg_type != "frame":
                continue

            try:
                jpeg_bytes = base64.b64decode(msg.get("data") or "")
            except Exception:
                continue
            if not jpeg_bytes:
                continue

            has_hands = _extract(detector, jpeg_bytes, frame_buffer)
            extract_count += 1

            if not has_hands:
                last_result = {
                    "sign": "Idle",
                    "confidence": 0.0,
                    "action_index": actions.index("Idle") if "Idle" in actions else 0,
                    "confidences": [0.0] * len(actions),
                    "passes_threshold": False,
                    "no_hands": True,
                }
            elif len(frame_buffer) < _MIN_FRAMES:
                write_frame(
                    sendall,
                    1,
                    json.dumps(
                        {
                            "type": "buffering",
                            "frames": len(frame_buffer),
                            "needed": _MIN_FRAMES,
                        }
                    ),
                )
                continue
            elif extract_count % _PREDICT_EVERY == 0:
                predicted = _predict(frame_buffer, actions)
                if predicted is not None:
                    predicted["no_hands"] = False
                    last_result = predicted
                    print(
                        "bim-detect raw={0} conf={1:.3f} pass={2}".format(
                            predicted["sign"],
                            predicted["confidence"],
                            predicted["passes_threshold"],
                        ),
                        flush=True,
                    )

            idle_idx = actions.index("Idle") if "Idle" in actions else 0
            if last_result.get("passes_threshold"):
                prediction_history.append(last_result["action_index"])
            else:
                prediction_history.append(idle_idx)

            # Strong single-frame accept
            strong = (
                has_hands
                and last_result.get("passes_threshold")
                and last_result.get("confidence", 0) >= _STRONG_CONFIDENCE
                and last_result.get("sign") != "Idle"
            )

            smoothed = _majority_vote(prediction_history, last_smoothed, actions)
            if strong and not smoothed and last_result["sign"] != last_smoothed:
                smoothed = last_result["sign"]

            now = time.time()
            if smoothed and (now - last_detection_at) >= _DETECTION_COOLDOWN:
                if smoothed != last_smoothed or (now - last_detection_at) > 1.0:
                    last_smoothed = smoothed
                    last_detection_at = now
                    prediction_history[:] = []
                    print("bim-detect SMOOTHED={0}".format(smoothed), flush=True)
                else:
                    smoothed = None
            elif smoothed:
                smoothed = None

            response = {
                "type": "prediction",
                "raw": {
                    "sign": last_result.get("sign"),
                    "confidence": last_result.get("confidence"),
                    "confidences": last_result.get("confidences"),
                },
                "no_hands": last_result.get("no_hands", False),
            }
            if smoothed:
                gloss = bim_lstm_service.gloss_id_for(smoothed)
                label = smoothed
                translated = translate_text(label, language, gloss or None)
                response["smoothed"] = {
                    "sign": smoothed,
                    "glossId": gloss,
                    "label": label,
                    "translatedText": translated or label,
                }
            write_frame(sendall, 1, json.dumps(response))
    finally:
        detector.close()
