"""Replay each filmed sign through the live path (JPEG, 10 fps, tracker, session).

Usage:  python3 scripts/test_bim_match_stream.py [ID ...]
"""

from __future__ import print_function

import os
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "scripts"))

from extract_bim_landmarks import vocabulary_signs  # noqa: E402
from services import bim_match  # noqa: E402
from services.bim_tracker import KP_DIM, LandmarkTracker  # noqa: E402


def replay(path, bank, fps_out=10.0):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    step = max(1, int(round(fps / fps_out)))
    tracker = LandmarkTracker()
    session = bim_match.MatchSession(bank)
    commits = []
    index = 0
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            if index % step == 0:
                small = cv2.resize(frame, (480, int(480 * frame.shape[0] / frame.shape[1])))
                _ok, jpg = cv2.imencode(".jpg", small, [cv2.IMWRITE_JPEG_QUALITY, 80])
                decoded = cv2.imdecode(jpg, cv2.IMREAD_COLOR)
                result = session.add(index / fps, tracker.process(decoded))
                if result["commit"]:
                    commits.append(result["commit"]["id"])
            index += 1
        for tail in range(20):
            result = session.add(index / fps + tail / fps_out, np.zeros(KP_DIM, dtype=np.float32))
    finally:
        cap.release()
        tracker.close()
    return commits


def main(argv):
    bank = bim_match.load_bank()
    for name, attr in (("BIM_MATCH_TAU", "tau"), ("BIM_MATCH_RATIO", "ratio")):
        if os.environ.get(name):
            bank.meta[attr] = float(os.environ[name])
    wanted = set(argv)
    right = wrong = silent = 0
    for sign_id, src in vocabulary_signs():
        if wanted and sign_id not in wanted:
            continue
        if sign_id not in bank.ids:
            continue
        commits = replay(os.path.join(ROOT, "web", src), bank)
        if not commits:
            silent += 1
            verdict = "silent"
        elif commits[0] == sign_id:
            right += 1
            verdict = "ok"
        else:
            wrong += 1
            verdict = "WRONG"
        print("{0:<20} {1:<7} {2}".format(sign_id, verdict, ",".join(commits)), flush=True)
    print("right={0} wrong={1} silent={2}".format(right, wrong, silent))


if __name__ == "__main__":
    main(sys.argv[1:])
