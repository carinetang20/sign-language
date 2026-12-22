"""WebSocket live detector matching the YouTube tutorial exactly.

Tutorial: MediaPipe Hands landmarks → RandomForest.predict → draw box + label
every frame (no hold/streak gates).
https://youtu.be/MJCSjXepaAM
"""

from __future__ import print_function

import base64
import json

import numpy as np

import os

from services.hand_vote import LetterVote
from services.rf_hand_sign import landmark_features_from_hand, load_model, status
from services.signspeak_live import read_frame, write_frame

RF_MIN = float(os.environ.get("HAND_RF_MIN", "0.42"))
VOTE_WINDOW = int(os.environ.get("HAND_VOTE_WINDOW", "7"))
VOTE_NEED = int(os.environ.get("HAND_VOTE_NEED", "4"))


def serve(rfile, sendall):
    import cv2
    import mediapipe as mp

    model = load_model()
    write_frame(sendall, 1, json.dumps(dict(status(), type="status")))
    if not model.ready():
        write_frame(
            sendall,
            1,
            json.dumps({"type": "error", "message": model.error or "RF model is not ready."}),
        )
        return

    # Tracking mode is more stable for webcam streams than static_image_mode.
    hands = mp.solutions.hands.Hands(
        static_image_mode=False,
        max_num_hands=1,
        min_detection_confidence=0.45,
        min_tracking_confidence=0.45,
    )
    voter = LetterVote(window=VOTE_WINDOW, need=VOTE_NEED)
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
            result = hands.process(rgb)
            if not result.multi_hand_landmarks:
                voter.push(None)
                write_frame(sendall, 1, json.dumps({"type": "prediction", "no_hands": True}))
                continue

            # Tutorial uses the first detected hand only.
            hand = result.multi_hand_landmarks[0]
            features, xs, ys = landmark_features_from_hand(hand)
            hit = model.predict(features) if len(features) == 42 else None
            height, width = frame.shape[:2]
            box = {
                "x1": int(min(xs) * width) - 10,
                "y1": int(min(ys) * height) - 10,
                "x2": int(max(xs) * width) + 10,
                "y2": int(max(ys) * height) + 10,
            }
            landmarks = [{"x": float(x), "y": float(y)} for x, y in zip(xs, ys)]
            response = {
                "type": "prediction",
                "no_hands": False,
                "box": box,
                "landmarks": landmarks,
                "raw": hit,
            }
            voted = None
            if hit and hit.get("sign") and float(hit.get("confidence") or 0) >= RF_MIN:
                voted = voter.push(hit.get("sign"), hit.get("confidence"))
            else:
                voter.push(None)
            if voted and voted.get("sign"):
                response["smoothed"] = voted
            write_frame(sendall, 1, json.dumps(response))
    finally:
        hands.close()
