"""Live WebSocket CNN detector (MediaPipe crop → Keras), youtu.be/ccNBdV9ppuA."""

from __future__ import print_function

import base64
import json

import numpy as np

import os

from services.cnn_hand_sign import detect_and_crop_hand, load_model, predict_crop, status
from services.hand_vote import LetterVote
from services.signspeak_live import read_frame, write_frame

CNN_MIN = float(os.environ.get("HAND_CNN_MIN", "0.62"))
CNN_MARGIN = float(os.environ.get("HAND_CNN_MARGIN", "0.12"))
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
            json.dumps({"type": "error", "message": model.error or "CNN model is not ready."}),
        )
        return

    hands = mp.solutions.hands.Hands(
        static_image_mode=False,
        max_num_hands=1,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5,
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

            crop, box = detect_and_crop_hand(frame, hands=hands)
            if crop is None:
                voter.push(None)
                write_frame(sendall, 1, json.dumps({"type": "prediction", "no_hands": True}))
                continue

            hit = predict_crop(crop, box)
            response = {
                "type": "prediction",
                "no_hands": bool(hit.get("no_hands")),
                "box": hit.get("box") or box,
                "raw": None
                if hit.get("no_hands")
                else {
                    "sign": hit.get("sign"),
                    "label": hit.get("label"),
                    "confidence": hit.get("confidence"),
                    "margin": hit.get("margin"),
                },
            }
            voted = None
            conf = float(hit.get("confidence") or 0)
            margin = float(hit.get("margin") or 0)
            if hit.get("sign") and conf >= CNN_MIN and margin >= CNN_MARGIN:
                voted = voter.push(hit.get("sign"), conf)
            else:
                voter.push(None)
            if voted and voted.get("sign"):
                response["smoothed"] = voted
            write_frame(sendall, 1, json.dumps(response))
    finally:
        hands.close()
