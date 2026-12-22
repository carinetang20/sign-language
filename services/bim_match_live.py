"""WebSocket live matcher: webcam frames in, committed BIM signs out.

The browser sends one JPEG at a time (and waits for the reply), tagged with a
capture timestamp. Landmarks are tracked server-side and matched against the
filmed-sign templates. A sign is only reported once it is both a close match
and clearly better than the runner-up, and then only if it stays on top across
several checks. Anything weaker is reported as "not sure" and never shown as
a translation.

Set BIM_MATCH_TAU / BIM_MATCH_RATIO to loosen or tighten the accept rule.
"""

from __future__ import print_function

import base64
import json
import os

import numpy as np

from services import bim_match
from services.bim_tracker import LandmarkTracker
from services.signspeak_live import read_frame, write_frame


def _override(bank):
    for name, attr in (("BIM_MATCH_TAU", "tau"), ("BIM_MATCH_RATIO", "ratio")):
        raw = (os.environ.get(name) or "").strip()
        if raw:
            try:
                bank.meta[attr] = float(raw)
            except ValueError:
                pass


def serve(rfile, sendall):
    import cv2

    bank = bim_match.load_bank()
    status = bim_match.status()
    write_frame(sendall, 1, json.dumps(dict(status, type="status")))
    if bank is None:
        write_frame(
            sendall,
            1,
            json.dumps({"type": "error", "message": status.get("detail") or "Sign templates are not built."}),
        )
        return
    _override(bank)

    tracker = LandmarkTracker(hand_confidence=0.28)
    session = bim_match.MatchSession(bank)
    started = None
    try:
        while True:
            opcode, payload = read_frame(rfile)
            if opcode == 8:
                write_frame(sendall, 8, payload[:2])
                break
            if opcode == 9:
                # Clients such as OkHttp ping to keep the socket alive and drop it
                # when no pong comes back.
                write_frame(sendall, 10, payload)
                continue
            if opcode != 1:
                continue
            try:
                msg = json.loads(payload.decode("utf-8"))
            except Exception:
                continue

            kind = msg.get("type")
            if kind == "reset":
                session.reset()
                write_frame(sendall, 1, json.dumps({"type": "reset_ack"}))
                continue
            if kind != "frame":
                continue

            try:
                jpeg = base64.b64decode(msg.get("data") or "")
                frame = cv2.imdecode(np.frombuffer(jpeg, dtype=np.uint8), cv2.IMREAD_COLOR)
            except Exception:
                frame = None
            if frame is None:
                write_frame(sendall, 1, json.dumps({"type": "prediction", "no_hands": True, "top": []}))
                continue

            stamp = msg.get("t")
            if not isinstance(stamp, (int, float)):
                stamp = (started or 0.0) * 1000.0
            if started is None:
                started = stamp / 1000.0
            seconds = stamp / 1000.0 - started

            keypoints = tracker.process(frame)
            result = session.add(seconds, keypoints)

            response = {
                "type": "prediction",
                "no_hands": result["no_hands"],
                "top": [
                    {"sign": sign_id, "label": bank.labels.get(sign_id, sign_id), "distance": round(dist, 3)}
                    for sign_id, dist in result["top"][:3]
                ],
            }
            commit = result["commit"]
            if commit:
                print(
                    "bim-match COMMIT {0} d={1:.2f} next={2:.2f}".format(
                        commit["id"], commit["distance"], commit["second"]
                    ),
                    flush=True,
                )
                response["smoothed"] = {
                    "sign": commit["id"],
                    "label": bank.labels.get(commit["id"], commit["id"]),
                    "confidence": commit["confidence"],
                    "distance": round(commit["distance"], 3),
                }
            elif result["top"]:
                print(
                    "bim-match look {0} d={1:.2f}".format(result["top"][0][0], result["top"][0][1]),
                    flush=True,
                )
            elif not result["no_hands"]:
                print("bim-match hands-seen (warming up)", flush=True)
            write_frame(sendall, 1, json.dumps(response))
    finally:
        tracker.close()
