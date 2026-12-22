"""Build RF training images from filmed BIM A–Z letter clips.

Extracts frames that contain a MediaPipe hand into data/rf_sign/<LETTER>/.
"""

from __future__ import print_function

import os
import sys

import cv2
import mediapipe as mp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIDEO_DIR = os.path.join(ROOT, "web", "videos")
DATA_DIR = os.path.join(ROOT, "data", "rf_sign")
LETTERS = [chr(code) for code in range(ord("A"), ord("Z") + 1)]
TARGET_PER_CLASS = int(os.environ.get("RF_FRAMES_PER_LETTER", "80"))


def sample_video(path, letter, hands, target):
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        return 0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    if total <= 0:
        cap.release()
        return 0

    out_dir = os.path.join(DATA_DIR, letter)
    os.makedirs(out_dir, exist_ok=True)
    # Wipe previous bootstrap frames for this letter.
    for name in os.listdir(out_dir):
        if name.startswith("bim_"):
            try:
                os.remove(os.path.join(out_dir, name))
            except OSError:
                pass

    step = max(1, total // max(target * 2, 1))
    saved = 0
    index = 0
    while saved < target:
        cap.set(cv2.CAP_PROP_POS_FRAMES, index)
        ok, frame = cap.read()
        if not ok:
            break
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        result = hands.process(rgb)
        if result.multi_hand_landmarks:
            out = os.path.join(out_dir, "bim_{0:03d}.jpg".format(saved))
            cv2.imwrite(out, frame)
            saved += 1
        index += step
        if index >= total:
            # Second pass with denser sampling if we are short.
            if step == 1:
                break
            step = 1
            index = 0
    cap.release()
    return saved


def main():
    hands = mp.solutions.hands.Hands(
        static_image_mode=True,
        max_num_hands=1,
        min_detection_confidence=0.35,
    )
    os.makedirs(DATA_DIR, exist_ok=True)
    totals = {}
    for letter in LETTERS:
        path = os.path.join(VIDEO_DIR, "bim-letter-{0}.mp4".format(letter.lower()))
        if not os.path.isfile(path):
            print("skip {0}: missing {1}".format(letter, path))
            continue
        count = sample_video(path, letter, hands, TARGET_PER_CLASS)
        totals[letter] = count
        print("{0}: {1} frames".format(letter, count))
    hands.close()
    print("Done. Classes with data: {0}".format(sum(1 for n in totals.values() if n > 0)))
    return 0 if any(totals.values()) else 1


if __name__ == "__main__":
    raise SystemExit(main())
