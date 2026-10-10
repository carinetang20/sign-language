"""WebSocket live YOLOv5: webcam JPEG in, boxes + a committed BIM sign out.

Follows the usual tutorial loop (hold the class for a few frames, then speak it)
so brief flickers do not become a translation.
"""

from __future__ import print_function

import base64
import json
import os

import numpy as np

from services import yolo_v5
from services.signspeak_live import read_frame, write_frame

HOLD = int(os.environ.get("YOLOV5_HOLD", "4"))
COOLDOWN = float(os.environ.get("YOLOV5_COOLDOWN", "1.8"))
CONF = float(os.environ.get("YOLOV5_CONF", "0.45"))


class _Vote(object):
    def __init__(self):
        self.sign = None
        self.count = 0
        self.last_commit = None
        self.last_at = -99.0
        self.t = 0.0

    def add(self, detections):
        self.t += 0.12
        if not detections:
            self.sign = None
            self.count = 0
            return None
        top = detections[0]
        if top["confidence"] < CONF:
            self.sign = None
            self.count = 0
            return None
        if top["sign"] == self.sign:
            self.count += 1
        else:
            self.sign = top["sign"]
            self.count = 1
        if self.count < HOLD:
            return None
        if self.sign == self.last_commit and (self.t - self.last_at) < COOLDOWN:
            return None
        self.last_commit = self.sign
        self.last_at = self.t
        self.count = 0
        return top


def serve(rfile, sendall):
    import cv2

    info = yolo_v5.status()
    write_frame(sendall, 1, json.dumps(dict(info, type="status")))
    if not info.get("loaded"):
        write_frame(
            sendall,
            1,
            json.dumps({"type": "error", "message": info.get("detail") or "YOLOv5 weights are missing."}),
        )
        return

    vote = _Vote()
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
            if msg.get("type") == "reset":
                vote = _Vote()
                write_frame(sendall, 1, json.dumps({"type": "reset_ack"}))
                continue
            if msg.get("type") != "frame":
                continue
            try:
                jpeg = base64.b64decode(msg.get("data") or "")
                frame = cv2.imdecode(np.frombuffer(jpeg, dtype=np.uint8), cv2.IMREAD_COLOR)
            except Exception:
                frame = None
            if frame is None:
                write_frame(sendall, 1, json.dumps({"type": "prediction", "boxes": [], "no_hands": True}))
                continue
            boxes = yolo_v5.detect(frame, conf=CONF)
            hit = vote.add(boxes)
            response = {
                "type": "prediction",
                "no_hands": len(boxes) == 0,
                "boxes": boxes[:4],
            }
            if hit:
                print("yolov5 COMMIT {0} p={1:.2f}".format(hit["sign"], hit["confidence"]), flush=True)
                response["smoothed"] = {
                    "sign": hit["sign"],
                    "label": hit["label"],
                    "confidence": hit["confidence"],
                }
            write_frame(sendall, 1, json.dumps(response))
    finally:
        return
