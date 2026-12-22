"""Live fused ASL alphabet detector (A–Z).

Combines:
  1. Random Forest on MediaPipe landmarks
  2. CNN on a square hand crop
  3. ASL alphabet LSTM sequence (good for motion letters)
  4. J/Z fingertip-path motion heuristics

Only emits a letter after confidence + temporal majority agree.
"""

from __future__ import print_function

import base64
import json
import os
from collections import deque

import numpy as np

from services.asl_alphabet import SEQUENCE as ASL_SEQUENCE
from services.asl_alphabet import load_asl_model
from services.asl_motion import MotionTracker, hand_xyz_vector
from services.cnn_hand_sign import load_model as load_cnn, predict_crop
from services.hand_vote import LetterVote
from services.rf_hand_sign import landmark_features_from_hand, load_model as load_rf
from services.signspeak_live import read_frame, write_frame

RF_MIN = float(os.environ.get("HAND_RF_MIN", "0.36"))
CNN_MIN = float(os.environ.get("HAND_CNN_MIN", "0.58"))
CNN_MARGIN = float(os.environ.get("HAND_CNN_MARGIN", "0.10"))
ASL_MIN = float(os.environ.get("HAND_ASL_MIN", "0.48"))
VOTE_WINDOW = int(os.environ.get("HAND_VOTE_WINDOW", "6"))
VOTE_NEED = int(os.environ.get("HAND_VOTE_NEED", "3"))
ALPHABET = [chr(c) for c in range(ord("A"), ord("Z") + 1)]


def _status(rf_model, cnn_model, asl_model):
    return {
        "type": "status",
        "engine": "hand-fuse",
        "loaded": bool(rf_model.ready() or cnn_model.ready() or asl_model.ready()),
        "rf": rf_model.ready(),
        "cnn": cnn_model.ready(),
        "asl": asl_model.ready(),
        "alphabet": ALPHABET,
        "socket": "/api/hand-detect",
        "tutorial": "ASL fingerspelling A–Z",
    }


def _norm(hit):
    if not hit or not hit.get("sign"):
        return None
    sign = str(hit.get("sign") or "").strip().upper()
    if sign not in ALPHABET:
        return None
    return {
        "sign": sign,
        "label": sign,
        "confidence": float(hit.get("confidence") or 0.0),
        "margin": float(hit.get("margin") or 0.0),
        "source": hit.get("source") or "model",
    }


def _fuse(rf_hit, cnn_hit, asl_hit, motion_hit):
    """Pick the best A–Z candidate for this frame."""
    rf = _norm(rf_hit)
    cnn = _norm(cnn_hit)
    asl = _norm(asl_hit)
    motion = _norm(motion_hit)

    rf_ok = rf and rf["confidence"] >= RF_MIN
    cnn_ok = cnn and cnn["confidence"] >= CNN_MIN and cnn["margin"] >= CNN_MARGIN
    asl_ok = asl and asl["confidence"] >= ASL_MIN
    motion_ok = motion and motion["confidence"] >= 0.55

    # Motion letters J/Z: trust path tracking when clear.
    if motion_ok and motion["sign"] in ("J", "Z"):
        return dict(motion, source=motion.get("source") or "motion")

    # Strong agreement between any two models.
    pool = [h for h in (rf if rf_ok else None, cnn if cnn_ok else None, asl if asl_ok else None) if h]
    for i in range(len(pool)):
        for j in range(i + 1, len(pool)):
            if pool[i]["sign"] == pool[j]["sign"]:
                conf = min(0.99, 0.5 * pool[i]["confidence"] + 0.5 * pool[j]["confidence"] + 0.12)
                return {
                    "sign": pool[i]["sign"],
                    "label": pool[i]["sign"],
                    "confidence": conf,
                    "source": "agree",
                }

    # Prefer RF for static fingerspelling; ASL sequence for harder shapes.
    ranked = []
    if rf_ok:
        ranked.append(("rf", rf["confidence"] + 0.04, rf))
    if asl_ok:
        ranked.append(("asl", asl["confidence"] + (0.08 if asl["sign"] in "JZ" else 0.0), asl))
    if cnn_ok:
        ranked.append(("cnn", cnn["confidence"], cnn))
    if motion_ok:
        ranked.append(("motion", motion["confidence"], motion))
    if not ranked:
        # Soft RF fallback so all trained letters can still surface.
        if rf and rf["confidence"] >= 0.28:
            return dict(rf, confidence=rf["confidence"] * 0.9, source="rf-soft")
        return None
    ranked.sort(key=lambda item: item[1], reverse=True)
    source, _score, hit = ranked[0]
    return dict(hit, source=source)


def serve(rfile, sendall):
    import cv2
    import mediapipe as mp

    rf_model = load_rf()
    cnn_model = load_cnn()
    asl_model = load_asl_model()
    write_frame(sendall, 1, json.dumps(_status(rf_model, cnn_model, asl_model)))
    if not (rf_model.ready() or cnn_model.ready() or asl_model.ready()):
        write_frame(
            sendall,
            1,
            json.dumps({"type": "error", "message": "No hand letter model is ready."}),
        )
        return

    track_hands = mp.solutions.hands.Hands(
        static_image_mode=False,
        max_num_hands=1,
        min_detection_confidence=0.4,
        min_tracking_confidence=0.4,
    )
    voter = LetterVote(window=VOTE_WINDOW, need=VOTE_NEED)
    motion = MotionTracker(length=20)
    asl_window = deque(maxlen=ASL_SEQUENCE)
    try:
        while True:
            opcode, payload = read_frame(rfile)
            if opcode == 8:
                write_frame(sendall, 8, payload[:2])
                break
            if opcode == 9:
                write_frame(sendall, 10, payload)
                continue
            if opcode != 1:
                continue
            try:
                msg = json.loads(payload.decode("utf-8"))
            except Exception:
                continue
            if msg.get("type") != "frame":
                continue
            try:
                jpeg = base64.b64decode(msg.get("data") or "")
                frame = cv2.imdecode(np.frombuffer(jpeg, dtype=np.uint8), cv2.IMREAD_COLOR)
            except Exception:
                frame = None
            if frame is None:
                write_frame(sendall, 1, json.dumps({"type": "prediction", "no_hands": True}))
                continue

            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            result = track_hands.process(rgb)
            if not result.multi_hand_landmarks:
                voter.push(None)
                motion.clear()
                asl_window.clear()
                write_frame(sendall, 1, json.dumps({"type": "prediction", "no_hands": True}))
                continue

            hand = result.multi_hand_landmarks[0]
            features, xs, ys = landmark_features_from_hand(hand)
            height, width = frame.shape[:2]
            x1 = max(0, int(min(xs) * width) - 16)
            y1 = max(0, int(min(ys) * height) - 16)
            x2 = min(width, int(max(xs) * width) + 16)
            y2 = min(height, int(max(ys) * height) + 16)
            side = max(x2 - x1, y2 - y1, 24)
            cx = (x1 + x2) // 2
            cy = (y1 + y2) // 2
            half = side // 2
            sx1 = max(0, cx - half)
            sy1 = max(0, cy - half)
            sx2 = min(width, cx + half)
            sy2 = min(height, cy + half)
            box = {"x1": sx1, "y1": sy1, "x2": sx2, "y2": sy2}

            rf_hit = rf_model.predict(features) if rf_model.ready() and len(features) == 42 else None
            cnn_hit = None
            if cnn_model.ready():
                crop = frame[sy1:sy2, sx1:sx2]
                if crop is not None and crop.size:
                    cnn_hit = predict_crop(crop, box)

            asl_hit = None
            if asl_model.ready():
                asl_window.append(hand_xyz_vector(hand))
                if len(asl_window) == ASL_SEQUENCE:
                    asl_hit = asl_model.predict(list(asl_window))

            motion_hit = motion.update(hand)
            candidate = _fuse(rf_hit, cnn_hit, asl_hit, motion_hit)
            voted = voter.push(
                None if not candidate else candidate["sign"],
                0.0 if not candidate else candidate["confidence"],
            )

            response = {
                "type": "prediction",
                "no_hands": False,
                "box": box,
                "alphabet": ALPHABET,
                "raw": {
                    "rf": rf_hit,
                    "cnn": None
                    if not cnn_hit or cnn_hit.get("no_hands")
                    else {
                        "sign": cnn_hit.get("sign"),
                        "confidence": cnn_hit.get("confidence"),
                        "margin": cnn_hit.get("margin"),
                    },
                    "asl": asl_hit,
                    "motion": motion_hit,
                    "candidate": candidate,
                },
            }
            if voted and voted.get("sign"):
                response["smoothed"] = {
                    "sign": voted["sign"],
                    "label": voted["label"],
                    "confidence": voted["confidence"],
                    "source": (candidate or {}).get("source") or "vote",
                    "votes": voted.get("votes"),
                }
            write_frame(sendall, 1, json.dumps(response))
    finally:
        track_hands.close()
