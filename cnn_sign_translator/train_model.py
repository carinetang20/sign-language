"""Train the Keras CNN from the sign-language-to-text video.

Architecture matches the tutorial:
Conv2D → MaxPool → Conv2D → MaxPool → Conv2D → MaxPool → Flatten → Dense → Dropout → Softmax
"""

from __future__ import print_function

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Prefer MediaPipe-cropped hands (video pipeline); fall back to full frames.
DATA_DIR = os.path.join(ROOT, "data", "cnn_sign")
FALLBACK_DIR = os.path.join(ROOT, "data", "rf_sign")
MODEL_PATH = os.path.join(ROOT, "models", "cnn_sign_model.h5")
LABELS_PATH = os.path.join(ROOT, "models", "cnn_sign_labels.json")
IMAGE_SIZE = 224
EPOCHS = int(os.environ.get("CNN_EPOCHS", "12"))
BATCH_SIZE = int(os.environ.get("CNN_BATCH", "16"))


def build_model(num_classes):
    from tensorflow.keras.layers import Conv2D, Dense, Dropout, Flatten, MaxPooling2D
    from tensorflow.keras.models import Sequential

    model = Sequential(
        [
            Conv2D(32, (3, 3), activation="relu", input_shape=(IMAGE_SIZE, IMAGE_SIZE, 3)),
            MaxPooling2D(2, 2),
            Conv2D(64, (3, 3), activation="relu"),
            MaxPooling2D(2, 2),
            Conv2D(128, (3, 3), activation="relu"),
            MaxPooling2D(2, 2),
            Flatten(),
            Dense(128, activation="relu"),
            Dropout(0.5),
            Dense(num_classes, activation="softmax"),
        ]
    )
    model.compile(optimizer="adam", loss="categorical_crossentropy", metrics=["accuracy"])
    return model


def main():
    data_dir = DATA_DIR if os.path.isdir(DATA_DIR) else FALLBACK_DIR
    if not os.path.isdir(data_dir):
        print("Missing {0}. Run prepare_crops.py or bootstrap rf_sign.".format(DATA_DIR), file=sys.stderr)
        return 1
    print("Training on {0}".format(data_dir))

    from tensorflow.keras.preprocessing.image import ImageDataGenerator

    data_gen = ImageDataGenerator(
        rescale=1.0 / 255,
        validation_split=0.2,
        rotation_range=12,
        width_shift_range=0.08,
        height_shift_range=0.08,
        zoom_range=0.1,
        horizontal_flip=False,
    )
    train_gen = data_gen.flow_from_directory(
        data_dir,
        target_size=(IMAGE_SIZE, IMAGE_SIZE),
        batch_size=BATCH_SIZE,
        class_mode="categorical",
        subset="training",
        shuffle=True,
    )
    val_gen = data_gen.flow_from_directory(
        data_dir,
        target_size=(IMAGE_SIZE, IMAGE_SIZE),
        batch_size=BATCH_SIZE,
        class_mode="categorical",
        subset="validation",
        shuffle=False,
    )
    labels = [None] * len(train_gen.class_indices)
    for name, index in train_gen.class_indices.items():
        labels[index] = name

    model = build_model(len(labels))
    history = model.fit(train_gen, epochs=EPOCHS, validation_data=val_gen)
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    model.save(MODEL_PATH)
    with open(LABELS_PATH, "w", encoding="utf-8") as handle:
        json.dump({"labels": labels, "imageSize": IMAGE_SIZE}, handle, indent=2)

    acc = history.history.get("val_accuracy") or history.history.get("accuracy") or [0]
    print("Saved {0}".format(MODEL_PATH))
    print("Labels ({0}): {1}".format(len(labels), ",".join(labels)))
    print("Final accuracy ~ {0:.1f}%".format(float(acc[-1]) * 100))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
