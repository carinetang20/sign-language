#!/usr/bin/env python3
"""Build a YOLOv5 dataset with tight hand boxes from the BIM reference films.

Frames without visible hands are dropped. Class names are the English BIM keys
used at inference (aku -> i, terima_kasih -> thank_you). Letter clips are skipped.
"""

from __future__ import annotations

import random
import shutil
import sys
from collections import defaultdict
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from config.roboflow import BIM_SIGNS
from services.bim_tracker import POSE_DIM, LandmarkTracker
from services.roboflow_service import normalize_class

VIDEOS = ROOT / "web" / "videos"
OUT = ROOT / "dataset" / "yolo_bim"
PREFER_EXT = {".mp4": 0, ".webm": 1, ".jpg": 2, ".jpeg": 3, ".png": 4}
MAX_PER_CLASS = 40
STRIDE = 2
PAD = 0.28


def class_from_stem(stem: str) -> str:
    name = stem.lower()
    if name.startswith("bim-"):
        name = name[4:]
    return normalize_class(name.replace("-", "_").replace(" ", "_"))


def pick_sources() -> dict[str, Path]:
    by_class: dict[str, list[Path]] = defaultdict(list)
    for path in sorted(VIDEOS.glob("bim-*")):
        if path.suffix.lower() not in PREFER_EXT:
            continue
        cls = class_from_stem(path.stem)
        if not cls or cls.startswith("letter_") or cls not in BIM_SIGNS:
            continue
        by_class[cls].append(path)
    chosen = {}
    for cls, paths in by_class.items():
        paths.sort(key=lambda p: (PREFER_EXT.get(p.suffix.lower(), 99), p.name))
        chosen[cls] = paths[0]
    return chosen


def box_from_keypoints(kp, pad=PAD):
    """YOLO cx cy w h from MediaPipe hands (and wrists if needed). None if empty."""
    kp = np.asarray(kp, dtype=np.float32)
    pose = kp[:POSE_DIM].reshape(33, 4)
    hands = kp[POSE_DIM:].reshape(2, 21, 3)
    xs, ys = [], []
    for hand in hands:
        if not np.any(hand):
            continue
        live = np.any(np.abs(hand) > 1e-6, axis=1)
        xs.extend(hand[live, 0].tolist())
        ys.extend(hand[live, 1].tolist())
    if len(xs) < 4:
        for idx in (15, 16, 19, 20, 13, 14):
            if pose[idx, 3] > 0.35:
                xs.append(float(pose[idx, 0]))
                ys.append(float(pose[idx, 1]))
    if len(xs) < 3:
        return None
    x1, x2 = min(xs), max(xs)
    y1, y2 = min(ys), max(ys)
    bw = max(x2 - x1, 0.04)
    bh = max(y2 - y1, 0.04)
    cx = (x1 + x2) / 2.0
    cy = (y1 + y2) / 2.0
    bw = min(0.98, bw * (1.0 + pad * 2))
    bh = min(0.98, bh * (1.0 + pad * 2))
    cx = min(1.0 - bw / 2.0, max(bw / 2.0, cx))
    cy = min(1.0 - bh / 2.0, max(bh / 2.0, cy))
    if bw < 0.05 or bh < 0.05:
        return None
    return cx, cy, bw, bh


def write_label(path: Path, class_id: int, box) -> None:
    cx, cy, bw, bh = box
    path.write_text("{0} {1:.6f} {2:.6f} {3:.6f} {4:.6f}\n".format(class_id, cx, cy, bw, bh))


def frames_from(path: Path):
    if path.suffix.lower() in {".jpg", ".jpeg", ".png"}:
        frame = cv2.imread(str(path))
        if frame is not None:
            yield frame
        return
    cap = cv2.VideoCapture(str(path))
    index = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if index % STRIDE == 0:
            yield frame
        index += 1
    cap.release()


def collect_class(cls: str, path: Path, tracker: LandmarkTracker):
    kept = []
    for frame in frames_from(path):
        box = box_from_keypoints(tracker.process(frame))
        if box is None:
            continue
        kept.append((frame, box))
        if len(kept) >= MAX_PER_CLASS:
            break
    return kept


def split_rows(rows, rng):
    rng.shuffle(rows)
    if len(rows) == 1:
        return rows, list(rows)
    cut = max(1, int(round(len(rows) * 0.82)))
    if cut >= len(rows):
        cut = len(rows) - 1
    return rows[:cut], rows[cut:]


def main() -> int:
    sources = pick_sources()
    if not sources:
        print("No BIM videos found.", file=sys.stderr)
        return 1
    if OUT.exists():
        shutil.rmtree(OUT)
    for split in ("train", "val"):
        (OUT / "images" / split).mkdir(parents=True)
        (OUT / "labels" / split).mkdir(parents=True)

    kept_classes = []
    pending = {}
    rng = random.Random(7)
    weak = []
    for cls, path in sources.items():
        tracker = LandmarkTracker(hand_confidence=0.25)
        try:
            rows = collect_class(cls, path, tracker)
        finally:
            tracker.close()
        if len(rows) < 4:
            weak.append("{0}:{1}".format(cls, len(rows)))
        if not rows:
            print("skip {0} (no hands)".format(cls))
            continue
        kept_classes.append(cls)
        pending[cls] = split_rows(rows, rng)
        print("{0}: {1} frames from {2}".format(cls, len(rows), path.name))

    names = sorted(kept_classes)
    class_id = {name: i for i, name in enumerate(names)}
    n_train = n_val = 0
    for cls in names:
        train_rows, val_rows = pending[cls]
        cid = class_id[cls]
        for split, group in (("train", train_rows), ("val", val_rows)):
            for i, (frame, box) in enumerate(group):
                stem = "{0}_{1:03d}".format(cls, i if split == "train" else 900 + i)
                image_path = OUT / "images" / split / (stem + ".jpg")
                cv2.imwrite(str(image_path), frame, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
                write_label(OUT / "labels" / split / (stem + ".txt"), cid, box)
                if split == "train":
                    n_train += 1
                else:
                    n_val += 1
        print("{0}: {1} train / {2} val".format(cls, len(train_rows), len(val_rows)))

    (OUT / "data.yaml").write_text(
        "path: {0}\ntrain: images/train\nval: images/val\nnc: {1}\nnames: {2}\n".format(
            OUT, len(names), names
        ),
        encoding="utf-8",
    )
    print("wrote {0} train / {1} val, {2} classes -> {3}".format(n_train, n_val, len(names), OUT))
    if weak:
        print("sparse classes: " + ", ".join(weak))
    return 0 if n_train and n_val else 1


if __name__ == "__main__":
    raise SystemExit(main())
