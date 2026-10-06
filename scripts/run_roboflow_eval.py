#!/usr/bin/env python3
"""Score the Roboflow BIM classifier on a held-out frame per class.

Hold-out rule: for each class folder, the last image is test; earlier images
are not scored. This is same-signer frame hold-out (documented in results).
Writes:
  dataset/results.json
  web/data/fyp-results.js
"""

from __future__ import annotations

import json
import sys
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from config.roboflow import load_settings  # noqa: E402
from services.roboflow_service import RoboflowError, infer_image, normalize_class  # noqa: E402


def class_id(name):
    """Folder/class id only — do not apply spoken-language aliases."""
    return str(name or "").strip().lower().replace("-", "_").replace(" ", "_")

CLASSIFY = ROOT / "dataset" / "roboflow_upload" / "classify"
OUT_JSON = ROOT / "dataset" / "results.json"
OUT_JS = ROOT / "web" / "data" / "fyp-results.js"


def class_images():
    if not CLASSIFY.is_dir():
        return {}
    mapping = {}
    for folder in sorted(CLASSIFY.iterdir()):
        if not folder.is_dir():
            continue
        images = sorted(
            [p for p in folder.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"}]
        )
        if images:
            mapping[folder.name] = images
    return mapping


def pick_test_images(mapping):
    """One held-out image per class (last frame)."""
    tests = []
    for cls, images in mapping.items():
        tests.append((cls, images[-1]))
    return tests


def macro_f1(y_true, y_pred, labels):
    f1s = []
    for label in labels:
        tp = sum(1 for t, p in zip(y_true, y_pred) if t == label and p == label)
        fp = sum(1 for t, p in zip(y_true, y_pred) if t != label and p == label)
        fn = sum(1 for t, p in zip(y_true, y_pred) if t == label and p != label)
        prec = tp / (tp + fp) if (tp + fp) else 0.0
        rec = tp / (tp + fn) if (tp + fn) else 0.0
        f1s.append(0.0 if (prec + rec) == 0 else 2 * prec * rec / (prec + rec))
    return sum(f1s) / len(f1s) if f1s else 0.0


def macro_precision_recall(y_true, y_pred, labels):
    precs, recs = [], []
    for label in labels:
        tp = sum(1 for t, p in zip(y_true, y_pred) if t == label and p == label)
        fp = sum(1 for t, p in zip(y_true, y_pred) if t != label and p == label)
        fn = sum(1 for t, p in zip(y_true, y_pred) if t == label and p != label)
        precs.append(tp / (tp + fp) if (tp + fp) else 0.0)
        recs.append(tp / (tp + fn) if (tp + fn) else 0.0)
    n = len(labels) or 1
    return sum(precs) / n, sum(recs) / n


def top_confused(y_true, y_pred, limit=8):
    pairs = Counter()
    for t, p in zip(y_true, y_pred):
        if t != p and p:
            pairs[(t, p)] += 1
    return [
        {"true": a, "predicted": b, "count": c}
        for (a, b), c in pairs.most_common(limit)
    ]


def main():
    settings = load_settings()
    if not (settings["api_key"] and settings["model"] and settings["version"]):
        print("Roboflow is not configured in .env", file=sys.stderr)
        return 1

    mapping = class_images()
    if not mapping:
        print("No classify dataset at", CLASSIFY, file=sys.stderr)
        return 1

    tests = pick_test_images(mapping)
    y_true, y_pred = [], []
    latencies = []
    errors = 0
    per_class = defaultdict(lambda: {"correct": 0, "total": 0})

    print(f"Evaluating {len(tests)} held-out images ({len(mapping)} classes)…")
    for i, (cls, path) in enumerate(tests, 1):
        raw = path.read_bytes()
        t0 = time.perf_counter()
        try:
            pred, conf = infer_image(raw, settings)
            ms = (time.perf_counter() - t0) * 1000
            latencies.append(ms)
            pred_n = class_id(normalize_class(pred)) if pred else ""
            true_n = class_id(cls)
            # Map app aliases back to dataset class ids when needed.
            if pred_n == "morning":
                pred_n = "pagi"
            if pred_n == "phone":
                pred_n = "telefon"
            if pred_n == "father":
                pred_n = "ayah"
            if pred_n == "mother":
                pred_n = "ibu"
            if pred_n == "i":
                pred_n = "aku"
            if pred_n == "you":
                pred_n = "awak"
            if pred_n == "family":
                pred_n = "keluarga"
            if pred_n == "car":
                pred_n = "kereta"
            if pred_n == "book":
                pred_n = "buku"
            if pred_n == "fire":
                pred_n = "api"
            if pred_n == "flood":
                pred_n = "banjir"
            y_true.append(true_n)
            y_pred.append(pred_n)
            per_class[true_n]["total"] += 1
            if pred_n == true_n:
                per_class[true_n]["correct"] += 1
            mark = "OK" if pred_n == true_n else "MISS"
            print(
                f"[{i}/{len(tests)}] {mark} true={true_n} pred={pred_n or '—'} "
                f"conf={conf if conf is not None else '—'} {ms:.0f}ms"
            )
        except RoboflowError as err:
            errors += 1
            y_true.append(class_id(cls))
            y_pred.append("")
            per_class[class_id(cls)]["total"] += 1
            print(f"[{i}/{len(tests)}] ERR {cls}: {err.code}")

    labels = sorted(mapping.keys())
    correct = sum(1 for t, p in zip(y_true, y_pred) if t == p and p)
    samples = len(y_true)
    accuracy = correct / samples if samples else 0.0
    precision, recall = macro_precision_recall(y_true, y_pred, labels)
    f1 = macro_f1(y_true, y_pred, labels)
    avg_ms = sum(latencies) / len(latencies) if latencies else None

    class_rows = [
        {
            "id": cls,
            "accuracy": round(vals["correct"] / vals["total"], 4) if vals["total"] else 0,
            "correct": vals["correct"],
            "total": vals["total"],
        }
        for cls, vals in sorted(per_class.items())
    ]

    payload = {
        "pending": False,
        "protocol": "same-signer frame hold-out (last image per class)",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "model": settings["model"],
        "version": str(settings["version"]),
        "task": settings["task"],
        "classes": len(labels),
        "samples": samples,
        "correct": correct,
        "errors": errors,
        "accuracy": round(accuracy, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "avgLatencyMs": round(avg_ms, 1) if avg_ms is not None else None,
        "confused": top_confused(y_true, y_pred),
        "perClass": class_rows,
        "dataset": {
            "source": "dataset/roboflow_upload/classify",
            "totalFrames": sum(len(v) for v in mapping.values()),
            "trainHint": "Roboflow v1 train/valid/test split from uploaded frames",
            "notes": (
                "Held-out frames come from the same filmed sources used to build the "
                "dataset. Signer-independent testing is future work."
            ),
        },
        "pipeline": [
            "Filmed BIM clips in web/videos",
            "Frame extraction + class folders",
            "Roboflow classification train (DINOv3 Small)",
            "Hosted infer API → 2Sign live interpreter",
        ],
        "limitations": [
            "Vocabulary is a starter BIM set, not the full language",
            "Hold-out uses same-signer frames, not unseen signers",
            "Continuous multi-sign grammar is not modelled",
            "Not a certified interpreting service",
        ],
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_text(
        "window.SB_FYP_RESULTS = " + json.dumps(payload) + ";\n",
        encoding="utf-8",
    )
    print("Wrote", OUT_JSON)
    print("Wrote", OUT_JS)
    print(
        f"accuracy={payload['accuracy']} precision={payload['precision']} "
        f"recall={payload['recall']} f1={payload['f1']} "
        f"avgLatencyMs={payload['avgLatencyMs']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
