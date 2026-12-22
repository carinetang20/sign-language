# Sign language detector (MediaPipe + Random Forest)

Follows the [Computer Vision Engineer tutorial](https://youtu.be/MJCSjXepaAM): collect hand images, extract MediaPipe landmarks, train a Random Forest, then run live webcam inference.

## Setup

```bash
pip install opencv-python mediapipe scikit-learn
```

## Pipeline

### 1. Collect images (optional webcam capture)

```bash
cd rf_sign_detector
python3 collect_imgs.py
```

Press `Q` when ready for each class. Default classes are `A`, `B`, `L` (100 frames each).

### 2. Or bootstrap from BIM letter films (recommended)

From the project root:

```bash
python3 rf_sign_detector/bootstrap_from_bim_letters.py
```

This samples frames with a visible hand from `web/videos/bim-letter-*.mp4` into `data/rf_sign/A` … `Z`.

### 3. Build landmark dataset

```bash
python3 rf_sign_detector/create_dataset.py
```

Writes `models/rf_hand_data.pickle`.

### 4. Train Random Forest

```bash
python3 rf_sign_detector/train_classifier.py
```

Writes `models/rf_hand_signs.p` and prints accuracy.

### 5. Live OpenCV window

```bash
python3 rf_sign_detector/inference_classifier.py
```

## 2Sign integration

When `models/rf_hand_signs.p` exists, the local server exposes `/api/rf-detect`. Translate uses it for live letter recognition alongside BIM film matching.
