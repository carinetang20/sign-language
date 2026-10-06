"""Extract pose + hand landmarks from every filmed BIM sign video.

Reads the sign list from web/data/bim-vocabulary.js, runs the shared landmark
tracker over each video, and caches one (frames, 1 + 258) array per sign under
dataset/landmarks/templates/. Column 0 is the frame timestamp in seconds; the
rest is pose(132) + left hand(63) + right hand(63).

Usage:  python3 scripts/extract_bim_landmarks.py [--force] [ID ...]
"""

from __future__ import print_function

import os
import re
import sys
import time

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from services.bim_tracker import POSE_DIM, LandmarkTracker  # noqa: E402

VOCAB_JS = os.path.join(ROOT, "web", "data", "bim-vocabulary.js")
CACHE_DIR = os.path.join(ROOT, "dataset", "landmarks", "templates")

LIVE_FPS = 10.0
PHASES = (0, 1, 2)
_SIGN_RE = re.compile(r"\{\s*id:\s*'([A-Z0-9_]+)',\s*src:\s*'([^']+)'")


def vocabulary_signs(include_letters=False):
    with open(VOCAB_JS, "r", encoding="utf-8") as handle:
        source = handle.read()
    signs = []
    for sign_id, src in _SIGN_RE.findall(source):
        if not include_letters and sign_id.startswith("LETTER_"):
            continue
        signs.append((sign_id, src))
    return signs


def _like_browser(frame):
    """Same downscale + JPEG round trip the browser applies before sending a frame."""
    width = 480
    height = max(2, int(round(width * frame.shape[0] / float(frame.shape[1]))))
    small = cv2.resize(frame, (width, height), interpolation=cv2.INTER_AREA)
    _ok, jpg = cv2.imencode(".jpg", small, [cv2.IMWRITE_JPEG_QUALITY, 80])
    return cv2.imdecode(jpg, cv2.IMREAD_COLOR)


def extract_video(path, phase, rate=LIVE_FPS):
    """Track every Nth frame (like the ~10 fps live stream); phase shifts which frames."""
    tracker = LandmarkTracker()
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    step = max(1, int(round(fps / rate)))
    rows = []
    index = 0
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            if index % step == phase % step:
                rows.append(np.concatenate([[index / fps], tracker.process(_like_browser(frame))]))
            index += 1
    finally:
        cap.release()
        tracker.close()
    return np.array(rows, dtype=np.float32)


def main(argv):
    force = "--force" in argv
    wanted = set(a for a in argv if not a.startswith("--"))
    os.makedirs(CACHE_DIR, exist_ok=True)
    started = time.time()
    for sign_id, src in vocabulary_signs():
        if wanted and sign_id not in wanted:
            continue
        path = os.path.join(ROOT, "web", src)
        if not os.path.exists(path):
            print("missing video: " + path)
            continue
        report = []
        for phase in PHASES:
            out = os.path.join(CACHE_DIR, "{0}.p{1}.npy".format(sign_id, phase))
            if os.path.exists(out) and not force:
                continue
            data = extract_video(path, phase)
            np.save(out, data)
            hands = float(np.mean(np.any(data[:, 1 + POSE_DIM :] != 0, axis=1))) if len(data) else 0.0
            report.append("{0}f/{1:.0%}".format(len(data), hands))
        if report:
            print("{0:<22} {1} ({2:.0f}s)".format(sign_id, " ".join(report), time.time() - started), flush=True)


if __name__ == "__main__":
    main(sys.argv[1:])
