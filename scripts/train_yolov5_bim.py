#!/usr/bin/env python3
"""Train a YOLOv5s BIM detector on hand-boxed frames, then copy best.pt.

    python3 scripts/build_yolo_bim_dataset.py
    pip install ultralytics torch torchvision
    python3 scripts/train_yolov5_bim.py
"""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

DATA = ROOT / "dataset" / "yolo_bim" / "data.yaml"
WEIGHTS = ROOT / "models" / "yolov5_bim.pt"


def device_name():
    try:
        import torch

        if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
            return "mps"
        if torch.cuda.is_available():
            return "0"
    except Exception:
        pass
    return "cpu"


def main() -> int:
    if "--skip-build" not in sys.argv:
        from scripts.build_yolo_bim_dataset import main as build

        code = build()
        if code:
            return code
    if not DATA.is_file():
        print("Missing {0}".format(DATA), file=sys.stderr)
        return 1
    try:
        from ultralytics import YOLO
    except ImportError:
        print("Install training extras: pip install ultralytics torch torchvision", file=sys.stderr)
        return 1
    epochs = 80
    if "--epochs" in sys.argv:
        epochs = int(sys.argv[sys.argv.index("--epochs") + 1])
    batch = 4
    if "--batch" in sys.argv:
        batch = int(sys.argv[sys.argv.index("--batch") + 1])
    try:
        model = YOLO("yolov5s.pt")
    except Exception:
        model = YOLO("yolov5su.pt")
    device = device_name()
    print("device={0} epochs={1} batch={2}".format(device, epochs, batch))
    model.train(
        data=str(DATA),
        epochs=epochs,
        imgsz=640,
        batch=batch,
        device=device,
        workers=0,
        project=str(ROOT / "runs"),
        name="yolov5_bim",
        exist_ok=True,
        patience=20,
        close_mosaic=12,
        mosaic=1.0,
        mixup=0.12,
        degrees=12.0,
        translate=0.12,
        scale=0.45,
        shear=2.0,
        fliplr=0.5,
        hsv_h=0.015,
        hsv_s=0.6,
        hsv_v=0.4,
        erasing=0.15,
        optimizer="AdamW",
        lr0=0.002,
        weight_decay=0.0005,
        plots=True,
    )
    best = ROOT / "runs" / "yolov5_bim" / "weights" / "best.pt"
    if not best.is_file():
        print("Training finished but best.pt was not written.", file=sys.stderr)
        return 1
    WEIGHTS.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(best, WEIGHTS)
    print("saved {0}".format(WEIGHTS))
    metrics = model.val(data=str(DATA), device=device, split="val", plots=False)
    boxmap = getattr(metrics, "box", None)
    if boxmap is not None:
        print(
            "val mAP50={0:.3f} mAP50-95={1:.3f}".format(
                float(boxmap.map50), float(boxmap.map)
            )
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
