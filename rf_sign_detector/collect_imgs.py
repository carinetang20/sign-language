"""Step 1 — collect webcam frames for each sign class (tutorial).

Default classes match the video: A, B, L. Change CLASSES / DATASET_SIZE as needed.
Press Q when ready, then hold the sign while frames are saved.
"""

from __future__ import print_function

import os
import sys

import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data", "rf_sign")
CLASSES = ["A", "B", "L"]
DATASET_SIZE = 100
CAMERA_INDEX = int(os.environ.get("RF_CAMERA", "0"))


def main():
    if not os.path.exists(DATA_DIR):
        os.makedirs(DATA_DIR)

    cap = cv2.VideoCapture(CAMERA_INDEX)
    if not cap.isOpened():
        print("Could not open camera index {0}".format(CAMERA_INDEX), file=sys.stderr)
        return 1

    for label in CLASSES:
        class_dir = os.path.join(DATA_DIR, label)
        if not os.path.exists(class_dir):
            os.makedirs(class_dir)

        print("Collecting data for class {0}".format(label))
        while True:
            ok, frame = cap.read()
            if not ok:
                continue
            cv2.putText(
                frame,
                'Ready for "{0}"? Press "Q"'.format(label),
                (40, 50),
                cv2.FONT_HERSHEY_SIMPLEX,
                1.1,
                (0, 255, 0),
                3,
                cv2.LINE_AA,
            )
            cv2.imshow("frame", frame)
            if cv2.waitKey(25) == ord("q"):
                break

        counter = 0
        while counter < DATASET_SIZE:
            ok, frame = cap.read()
            if not ok:
                continue
            cv2.imshow("frame", frame)
            cv2.waitKey(25)
            cv2.imwrite(os.path.join(class_dir, "{0}.jpg".format(counter)), frame)
            counter += 1
        print("Saved {0} frames for {1}".format(DATASET_SIZE, label))

    cap.release()
    cv2.destroyAllWindows()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
