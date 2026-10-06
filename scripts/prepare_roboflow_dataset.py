#!/usr/bin/env python3
"""Build a pre-labeled Roboflow upload folder from web/videos/bim-* media.

Labels come from filenames (bim-thank-you.mp4 -> class thank_you).
Produces:
  dataset/roboflow_upload/classify/<class>/*.jpg   — folder-per-class (best)
  dataset/roboflow_upload/detect/images + labels   — YOLO boxes (full frame)
  dataset/roboflow_upload/classes.txt
"""

from __future__ import annotations

import shutil
import sys
from collections import defaultdict
from pathlib import Path

import cv2

ROOT = Path(__file__).resolve().parent.parent
VIDEOS = ROOT / "web" / "videos"
OUT = ROOT / "dataset" / "roboflow_upload"
FRAMES_PER_VIDEO = 4
PREFER_EXT = {".mp4": 0, ".webm": 1, ".jpg": 2, ".jpeg": 3, ".png": 4}


def class_from_stem(stem: str) -> str:
    name = stem.lower()
    if name.startswith("bim-"):
        name = name[4:]
    return name.replace("-", "_").replace(" ", "_")


def pick_sources() -> dict[str, Path]:
    """One best media file per class stem (prefer mp4 over webm/jpg)."""
    by_class: dict[str, list[Path]] = defaultdict(list)
    for path in sorted(VIDEOS.glob("bim-*")):
        if path.suffix.lower() not in PREFER_EXT:
            continue
        by_class[class_from_stem(path.stem)].append(path)

    chosen: dict[str, Path] = {}
    for cls, paths in by_class.items():
        paths.sort(key=lambda p: (PREFER_EXT.get(p.suffix.lower(), 99), p.name))
        chosen[cls] = paths[0]
    return chosen


def extract_video_frames(path: Path, n: int) -> list:
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        return []
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    if total <= 0:
        # Fall back to reading sequentially
        frames = []
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            frames.append(frame)
        cap.release()
        if not frames:
            return []
        if len(frames) <= n:
            return frames
        step = max(1, len(frames) // n)
        return [frames[min(i * step, len(frames) - 1)] for i in range(n)]

    indices = [0]
    if n > 1 and total > 1:
        for i in range(1, n):
            indices.append(int(round(i * (total - 1) / (n - 1))))
    # unique, sorted
    indices = sorted(set(indices))

    out = []
    for idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ok, frame = cap.read()
        if ok and frame is not None:
            out.append(frame)
    cap.release()
    return out


def write_yolo_label(label_path: Path, class_id: int) -> None:
    # Full-frame box: class cx cy w h (normalized)
    label_path.write_text(f"{class_id} 0.5 0.5 1.0 1.0\n", encoding="utf-8")


def main() -> int:
    if not VIDEOS.is_dir():
        print(f"Missing videos folder: {VIDEOS}", file=sys.stderr)
        return 1

    sources = pick_sources()
    if not sources:
        print("No bim-* media found.", file=sys.stderr)
        return 1

    if OUT.exists():
        shutil.rmtree(OUT)

    classify_root = OUT / "classify"
    detect_images = OUT / "detect" / "images"
    detect_labels = OUT / "detect" / "labels"
    classify_root.mkdir(parents=True)
    detect_images.mkdir(parents=True)
    detect_labels.mkdir(parents=True)

    classes = sorted(sources.keys())
    class_to_id = {name: i for i, name in enumerate(classes)}
    (OUT / "classes.txt").write_text("\n".join(classes) + "\n", encoding="utf-8")

    total_frames = 0
    failures: list[str] = []

    for cls, path in sorted(sources.items()):
        class_dir = classify_root / cls
        class_dir.mkdir(parents=True, exist_ok=True)
        cid = class_to_id[cls]

        if path.suffix.lower() in {".jpg", ".jpeg", ".png"}:
            frames = [cv2.imread(str(path))]
            if frames[0] is None:
                failures.append(path.name)
                continue
        else:
            frames = extract_video_frames(path, FRAMES_PER_VIDEO)
            if not frames:
                failures.append(path.name)
                continue

        for i, frame in enumerate(frames):
            fname = f"{cls}_{i:02d}.jpg"
            class_path = class_dir / fname
            detect_path = detect_images / fname
            cv2.imwrite(str(class_path), frame, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
            cv2.imwrite(str(detect_path), frame, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
            write_yolo_label(detect_labels / f"{cls}_{i:02d}.txt", cid)
            total_frames += 1

    data_yaml = OUT / "detect" / "data.yaml"
    data_yaml.write_text(
        "path: .\n"
        "train: images\n"
        "val: images\n"
        f"nc: {len(classes)}\n"
        f"names: {classes}\n",
        encoding="utf-8",
    )

    readme = OUT / "HOW_TO_UPLOAD.txt"
    readme.write_text(
        "Pre-labeled BIM dataset for Roboflow (built from web/videos filenames).\n"
        "\n"
        "RECOMMENDED — Classification (no drawing boxes):\n"
        "1. Roboflow → New Project → Single-Label Classification\n"
        "2. Upload folder: classify/\n"
        "   (each subfolder name is the class, e.g. thank_you, al_quran)\n"
        "3. Generate → Train → Deploy\n"
        "4. Put key/model/version in .env with ROBOFLOW_TASK=classify\n"
        "\n"
        "ALTERNATIVE — Object Detection (already has YOLO labels):\n"
        "1. New Project → Object Detection\n"
        "2. Upload detect/images + detect/labels (YOLO) and classes.txt\n"
        "   Boxes are full-frame; fine for a first model, not perfect localization.\n"
        "3. Train → Deploy with ROBOFLOW_TASK=detect\n"
        "\n"
        f"Classes: {len(classes)}\n"
        f"Frames: {total_frames}\n",
        encoding="utf-8",
    )

    print(f"Classes: {len(classes)}")
    print(f"Frames:  {total_frames}")
    print(f"Output:  {OUT}")
    if failures:
        print("Failed to read:")
        for name in failures:
            print(f"  - {name}")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
