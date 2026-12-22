"""Step 2 — MediaPipe landmarks → pickle dataset (tutorial).

Reads images under data/rf_sign/<CLASS>/*.jpg and writes models/rf_hand_data.pickle.
Features are wrist-relative (x - min_x, y - min_y) for one hand (42 values).
"""

from __future__ import print_function

import os
import pickle
import sys

import cv2
import mediapipe as mp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data", "rf_sign")
OUT_PATH = os.path.join(ROOT, "models", "rf_hand_data.pickle")


def landmark_features(hand_landmarks):
    xs = [p.x for p in hand_landmarks.landmark]
    ys = [p.y for p in hand_landmarks.landmark]
    min_x, min_y = min(xs), min(ys)
    features = []
    for x, y in zip(xs, ys):
        features.append(x - min_x)
        features.append(y - min_y)
    return features


def main():
    if not os.path.isdir(DATA_DIR):
        print("Missing image folder: {0}".format(DATA_DIR), file=sys.stderr)
        print("Run collect_imgs.py or bootstrap_from_bim_letters.py first.", file=sys.stderr)
        return 1

    hands = mp.solutions.hands.Hands(static_image_mode=True, min_detection_confidence=0.3)
    data = []
    labels = []
    skipped = 0

    classes = sorted(
        name for name in os.listdir(DATA_DIR)
        if os.path.isdir(os.path.join(DATA_DIR, name)) and not name.startswith(".")
    )
    for label in classes:
        class_dir = os.path.join(DATA_DIR, label)
        for name in sorted(os.listdir(class_dir)):
            if not name.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
                continue
            path = os.path.join(class_dir, name)
            image = cv2.imread(path)
            if image is None:
                skipped += 1
                continue
            rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            result = hands.process(rgb)
            if not result.multi_hand_landmarks:
                skipped += 1
                continue
            # Tutorial assumes one hand → fixed 42-length feature vector.
            features = landmark_features(result.multi_hand_landmarks[0])
            if len(features) != 42:
                skipped += 1
                continue
            data.append(features)
            labels.append(label)

    hands.close()
    if not data:
        print("No landmark samples found.", file=sys.stderr)
        return 1

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "wb") as handle:
        pickle.dump({"data": data, "labels": labels}, handle)

    print("Saved {0} samples ({1} classes) → {2}".format(len(data), len(set(labels)), OUT_PATH))
    print("Skipped {0} images without a clear hand.".format(skipped))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
