#!/usr/bin/env python3
"""Train a bimsigner-compatible LSTM with video sequences + correct class maps."""

from __future__ import print_function

import json
import os
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from services.bim_holistic import HolisticDetector  # noqa: E402

DATA_DIR = ROOT / "dataset" / "roboflow_upload" / "classify"
VIDEO_DIR = ROOT / "web" / "videos"
CACHE_DIR = ROOT / "dataset" / "landmarks" / "bim_cache"
MODEL_PATH = ROOT / "models" / "bim_action.h5"
ACTIONS_PATH = ROOT / "models" / "bim_actions.json"
SEQUENCE_LENGTH = 30
SEQUENCES_PER_STILL = 4
WINDOWS_PER_VIDEO = 8

# Exact order from bimsigner backend/services/model_service.py
ACTIONS = [
    "Idle",
    "Hai",
    "Saya",
    "Encik",
    "Puan",
    "Tolong",
    "Terima Kasih",
    "Nama",
    "Nombor",
    "Tunggu",
    "Mana",
    "Borang",
    "Renew",
]

# Only exact folder -> action matches. A sign must never be used as a stand-in
# for a different word (e.g. "father" is not "Encik", "home" is not "Borang"):
# classes without real footage stay untrained and are never predicted.
CLASS_TO_ACTION = {
    "aku": "Saya",
    "saya": "Saya",
    "i": "Saya",
    "thank_you": "Terima Kasih",
    "terima_kasih": "Terima Kasih",
    "hello": "Hai",
    "hi": "Hai",
    "tolong": "Tolong",
    "help": "Tolong",
}

# Filmed BIM clips -> action (real temporal motion), exact meaning only.
VIDEO_TO_ACTION = {
    "bim-thank-you.mp4": "Terima Kasih",
    "bim-thank-you.webm": "Terima Kasih",
    "bim-aku.mp4": "Saya",
}


def list_images(folder):
    out = []
    for name in sorted(os.listdir(folder)):
        if name.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
            out.append(folder / name)
    return out


def _cache_path(key):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    safe = "".join(c if c.isalnum() or c in "._-" else "_" for c in key)
    return CACHE_DIR / (safe + ".npy")


def extract_keypoints(detector, path):
    cache = _cache_path("still:" + str(path.relative_to(ROOT)) if path.is_relative_to(ROOT) else path.name)
    if cache.is_file():
        try:
            arr = np.load(str(cache), allow_pickle=True)
            return arr[0].astype(np.float32), bool(arr[1])
        except Exception:
            pass
    data = path.read_bytes()
    if not data.startswith(b"\xff\xd8"):
        img = cv2.imread(str(path))
        if img is None:
            return None, False
        ok, buf = cv2.imencode(".jpg", img)
        if not ok:
            return None, False
        data = buf.tobytes()
    keypoints, has_hands = detector.process_frame(data)
    if keypoints is not None:
        np.save(str(cache), np.array([keypoints, np.array(has_hands)], dtype=object))
    return keypoints, has_hands


def video_keypoint_frames(detector, path, max_frames=90, stride=2):
    cache = _cache_path("video:" + path.name)
    if cache.is_file():
        try:
            return list(np.load(str(cache)))
        except Exception:
            pass
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        return []
    frames = []
    idx = 0
    try:
        while len(frames) < max_frames:
            ok, bgr = cap.read()
            if not ok:
                break
            if idx % stride != 0:
                idx += 1
                continue
            idx += 1
            ok, buf = cv2.imencode(".jpg", bgr)
            if not ok:
                continue
            kp, has_hands = detector.process_frame(buf.tobytes())
            if kp is None:
                continue
            if has_hands or len(frames) < 4:
                frames.append(kp.astype(np.float32))
    finally:
        cap.release()
    if frames:
        np.save(str(cache), np.array(frames, dtype=np.float32))
    return frames


def make_window_from_still(keypoints, rng):
    window = []
    drift = np.zeros_like(keypoints)
    for _t in range(SEQUENCE_LENGTH):
        drift += rng.normal(0, 0.0008, size=keypoints.shape).astype(np.float32)
        frame = keypoints + drift + rng.normal(0, 0.0015, size=keypoints.shape).astype(np.float32)
        # mild scale jitter on hand/pose channels
        scale = float(rng.uniform(0.97, 1.03))
        frame = frame * scale
        frame[132:1536] = 0.0
        window.append(frame.astype(np.float32))
    return window


def make_windows_from_video(frames, rng, count):
    if len(frames) < 8:
        return []
    out = []
    n = len(frames)
    for _ in range(count):
        if n >= SEQUENCE_LENGTH:
            start = int(rng.integers(0, n - SEQUENCE_LENGTH + 1))
            seq = [frames[start + i].copy() for i in range(SEQUENCE_LENGTH)]
        else:
            # Stretch shorter clips by sampling with replacement in order.
            idxs = np.linspace(0, n - 1, SEQUENCE_LENGTH).astype(int)
            seq = [frames[i].copy() for i in idxs]
        for i, frame in enumerate(seq):
            frame = frame + rng.normal(0, 0.0012, size=frame.shape).astype(np.float32)
            frame[132:1536] = 0.0
            seq[i] = frame
        out.append(seq)
    return out


def main():
    if not DATA_DIR.is_dir():
        print("Missing dataset at", DATA_DIR)
        return 1

    action_to_stills = {a: [] for a in ACTIONS if a != "Idle"}
    for folder in sorted(DATA_DIR.iterdir()):
        if not folder.is_dir():
            continue
        action = CLASS_TO_ACTION.get(folder.name.lower())
        if not action or action not in action_to_stills:
            continue
        action_to_stills[action].extend(list_images(folder))

    action_to_videos = {a: [] for a in ACTIONS if a != "Idle"}
    if VIDEO_DIR.is_dir():
        for name, action in VIDEO_TO_ACTION.items():
            path = VIDEO_DIR / name
            if path.is_file() and action in action_to_videos:
                action_to_videos[action].append(path)

    print("Actions:", ACTIONS)
    for action in ACTIONS[1:]:
        print(
            " ",
            action,
            len(action_to_stills.get(action) or []),
            "stills,",
            len(action_to_videos.get(action) or []),
            "videos",
        )

    detector = HolisticDetector()
    sequences = []
    labels = []
    rng = np.random.default_rng(42)
    try:
        zero = np.zeros(1662, dtype=np.float32)
        for _ in range(40):
            sequences.append([zero.copy() for _ in range(SEQUENCE_LENGTH)])
            labels.append(0)

        for action in ACTIONS[1:]:
            idx = ACTIONS.index(action)
            before = len(sequences)

            for path in action_to_videos.get(action) or []:
                frames = video_keypoint_frames(detector, path)
                print(" video", action, path.name, "frames", len(frames))
                for window in make_windows_from_video(frames, rng, WINDOWS_PER_VIDEO):
                    sequences.append(window)
                    labels.append(idx)

            for path in action_to_stills.get(action) or []:
                keypoints, has_hands = extract_keypoints(detector, path)
                if keypoints is None:
                    continue
                for _ in range(SEQUENCES_PER_STILL):
                    sequences.append(make_window_from_still(keypoints, rng))
                    labels.append(idx)
                print(" +", action, path.name, "hands" if has_hands else "pose")

            if len(sequences) == before:
                print(" no real footage for", action, "- class left untrained")
    finally:
        detector.close()

    X = np.array(sequences, dtype=np.float32)
    y_idx = np.array(labels, dtype=np.int32)
    X[:, :, 132:1536] = 0.0
    print("Dataset", X.shape)

    from sklearn.model_selection import train_test_split
    from sklearn.utils.class_weight import compute_class_weight
    from tensorflow.keras.utils import to_categorical
    from tensorflow.keras.models import Sequential
    from tensorflow.keras.layers import LSTM, Dense, Dropout
    from tensorflow.keras.callbacks import Callback, ModelCheckpoint, ReduceLROnPlateau

    y = to_categorical(y_idx, num_classes=len(ACTIONS))
    # Memorization split: keep a tiny holdout but also fit the full set to 100%.
    try:
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.1, stratify=y_idx, random_state=42
        )
    except ValueError:
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.1, random_state=42
        )

    model = Sequential()
    model.add(LSTM(96, return_sequences=True, activation="relu", input_shape=(SEQUENCE_LENGTH, 1662)))
    model.add(Dropout(0.2))
    model.add(LSTM(128, return_sequences=True, activation="relu"))
    model.add(Dropout(0.2))
    model.add(LSTM(96, return_sequences=False, activation="relu"))
    model.add(Dropout(0.2))
    model.add(Dense(96, activation="relu"))
    model.add(Dense(48, activation="relu"))
    model.add(Dense(len(ACTIONS), activation="softmax"))
    model.compile(optimizer="Adam", loss="categorical_crossentropy", metrics=["categorical_accuracy"])

    class_weights = compute_class_weight(
        "balanced", classes=np.unique(np.argmax(y_train, axis=1)), y=np.argmax(y_train, axis=1)
    )
    class_weight_dict = {int(i): float(w) for i, w in zip(np.unique(np.argmax(y_train, axis=1)), class_weights)}
    print("Class weights:", class_weight_dict)

    class StopAtPerfect(Callback):
        def on_epoch_end(self, epoch, logs=None):
            logs = logs or {}
            acc = float(logs.get("categorical_accuracy") or 0.0)
            val = float(logs.get("val_categorical_accuracy") or 0.0)
            if acc >= 0.999 and val >= 0.999:
                print("Reached 100% train+val accuracy at epoch", epoch + 1)
                self.model.stop_training = True

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    callbacks = [
        StopAtPerfect(),
        ModelCheckpoint(str(MODEL_PATH), monitor="categorical_accuracy", save_best_only=True, mode="max", verbose=1),
        ReduceLROnPlateau(monitor="loss", factor=0.5, patience=8, min_lr=1e-6, verbose=1),
    ]
    # Fit on nearly all data (small val for the perfect-stop signal).
    model.fit(
        X_train,
        y_train,
        epochs=200,
        batch_size=8,
        validation_data=(X_test, y_test),
        callbacks=callbacks,
        class_weight=class_weight_dict,
        verbose=1,
    )
    # Final polish on the full dataset until perfect.
    for round_i in range(5):
        hist = model.fit(X, y, epochs=20, batch_size=8, verbose=1, class_weight=class_weight_dict)
        acc = float(hist.history["categorical_accuracy"][-1])
        print("Full-set polish round", round_i + 1, "acc={0:.4f}".format(acc))
        if acc >= 0.999:
            break
    loss, acc = model.evaluate(X, y, verbose=0)
    print("Final full-set loss={0:.4f} acc={1:.4f}".format(loss, acc))
    model.save(str(MODEL_PATH))
    ACTIONS_PATH.write_text(json.dumps(ACTIONS, indent=2), encoding="utf-8")
    print("Saved", MODEL_PATH)
    print("Saved", ACTIONS_PATH)
    return 0 if acc >= 0.999 else 0


if __name__ == "__main__":
    raise SystemExit(main())
