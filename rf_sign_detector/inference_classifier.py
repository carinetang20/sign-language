"""Step 4 — live webcam inference (tutorial).

Loads models/rf_hand_signs.p and draws the predicted letter on the camera feed.
Press Esc to quit.
"""

from __future__ import print_function

import os
import pickle
import sys

import cv2
import mediapipe as mp
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(ROOT, "models", "rf_hand_signs.p")
CAMERA_INDEX = int(os.environ.get("RF_CAMERA", "0"))


def landmark_features(hand_landmarks):
    xs = [p.x for p in hand_landmarks.landmark]
    ys = [p.y for p in hand_landmarks.landmark]
    min_x, min_y = min(xs), min(ys)
    features = []
    for x, y in zip(xs, ys):
        features.append(x - min_x)
        features.append(y - min_y)
    return features, xs, ys


def main():
    if not os.path.isfile(MODEL_PATH):
        print("Missing {0}. Train with train_classifier.py first.".format(MODEL_PATH), file=sys.stderr)
        return 1

    with open(MODEL_PATH, "rb") as handle:
        payload = pickle.load(handle)
    model = payload["model"]

    cap = cv2.VideoCapture(CAMERA_INDEX)
    if not cap.isOpened():
        print("Could not open camera index {0}".format(CAMERA_INDEX), file=sys.stderr)
        return 1

    hands = mp.solutions.hands.Hands(static_image_mode=True, min_detection_confidence=0.3)
    drawer = mp.solutions.drawing_utils
    styles = mp.solutions.drawing_styles

    while True:
        ok, frame = cap.read()
        if not ok:
            continue
        height, width, _ = frame.shape
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        result = hands.process(rgb)

        if result.multi_hand_landmarks:
            hand = result.multi_hand_landmarks[0]
            drawer.draw_landmarks(
                frame,
                hand,
                mp.solutions.hands.HAND_CONNECTIONS,
                styles.get_default_hand_landmarks_style(),
                styles.get_default_hand_connections_style(),
            )
            features, xs, ys = landmark_features(hand)
            if len(features) == 42:
                prediction = model.predict([np.asarray(features, dtype=np.float32)])[0]
                probs = None
                if hasattr(model, "predict_proba"):
                    probs = model.predict_proba([np.asarray(features, dtype=np.float32)])[0]
                    confidence = float(np.max(probs))
                else:
                    confidence = 1.0
                label = str(prediction)
                x1 = int(min(xs) * width) - 10
                y1 = int(min(ys) * height) - 10
                x2 = int(max(xs) * width) + 10
                y2 = int(max(ys) * height) + 10
                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 0, 0), 4)
                cv2.putText(
                    frame,
                    "{0} {1:.0f}%".format(label, confidence * 100),
                    (x1, max(30, y1 - 10)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    1.3,
                    (0, 0, 0),
                    3,
                    cv2.LINE_AA,
                )

        cv2.imshow("RF sign detector", frame)
        if cv2.waitKey(1) == 27:
            break

    hands.close()
    cap.release()
    cv2.destroyAllWindows()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
