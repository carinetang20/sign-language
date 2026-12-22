"""Crop hands from data/rf_sign into data/cnn_sign for CNN training (video pipeline)."""

from __future__ import print_function

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "rf_sign")
DST = os.path.join(ROOT, "data", "cnn_sign")


def main():
    import cv2
    import mediapipe as mp

    if not os.path.isdir(SRC):
        print("Missing {0}".format(SRC), file=sys.stderr)
        return 1

    hands = mp.solutions.hands.Hands(
        static_image_mode=True,
        max_num_hands=1,
        min_detection_confidence=0.4,
    )
    kept = 0
    skipped = 0
    try:
        for letter in sorted(os.listdir(SRC)):
            src_dir = os.path.join(SRC, letter)
            if not os.path.isdir(src_dir) or letter.startswith("."):
                continue
            dst_dir = os.path.join(DST, letter)
            os.makedirs(dst_dir, exist_ok=True)
            for name in sorted(os.listdir(src_dir)):
                if not name.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
                    continue
                path = os.path.join(src_dir, name)
                frame = cv2.imread(path)
                if frame is None:
                    skipped += 1
                    continue
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                result = hands.process(rgb)
                if not result.multi_hand_landmarks:
                    skipped += 1
                    continue
                height, width = frame.shape[:2]
                pts = result.multi_hand_landmarks[0].landmark
                xs = [p.x for p in pts]
                ys = [p.y for p in pts]
                x1 = max(0, int(min(xs) * width) - 20)
                y1 = max(0, int(min(ys) * height) - 20)
                x2 = min(width, int(max(xs) * width) + 20)
                y2 = min(height, int(max(ys) * height) + 20)
                if x2 - x1 < 8 or y2 - y1 < 8:
                    skipped += 1
                    continue
                crop = frame[y1:y2, x1:x2]
                out = os.path.join(dst_dir, name)
                cv2.imwrite(out, crop)
                kept += 1
    finally:
        hands.close()

    print("Wrote {0} cropped hands to {1} (skipped {2})".format(kept, DST, skipped))
    return 0 if kept else 1


if __name__ == "__main__":
    raise SystemExit(main())
