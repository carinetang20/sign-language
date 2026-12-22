"""Step 3 — train RandomForestClassifier (tutorial)."""

from __future__ import print_function

import os
import pickle
import sys

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "models", "rf_hand_data.pickle")
MODEL_PATH = os.path.join(ROOT, "models", "rf_hand_signs.p")


def main():
    if not os.path.isfile(DATA_PATH):
        print("Missing {0}. Run create_dataset.py first.".format(DATA_PATH), file=sys.stderr)
        return 1

    with open(DATA_PATH, "rb") as handle:
        payload = pickle.load(handle)

    data = np.asarray(payload["data"], dtype=np.float32)
    labels = np.asarray(payload["labels"])
    if len(data) < 10:
        print("Need more samples to train (got {0}).".format(len(data)), file=sys.stderr)
        return 1

    x_train, x_test, y_train, y_test = train_test_split(
        data, labels, test_size=0.2, shuffle=True, stratify=labels, random_state=42
    )

    model = RandomForestClassifier(
        n_estimators=400,
        max_depth=None,
        min_samples_leaf=1,
        class_weight="balanced_subsample",
        n_jobs=-1,
        random_state=42,
    )
    model.fit(x_train, y_train)
    predicted = model.predict(x_test)
    score = accuracy_score(predicted, y_test)
    print("{0:.1f}% of samples were classified correctly!".format(score * 100))

    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    with open(MODEL_PATH, "wb") as handle:
        pickle.dump(
            {
                "model": model,
                "labels": sorted(set(labels.tolist())),
                "feature_size": int(data.shape[1]),
                "accuracy": float(score),
            },
            handle,
        )
    print("Saved model → {0}".format(MODEL_PATH))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
