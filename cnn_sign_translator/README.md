# Sign language to text (CNN + MediaPipe)

Implements the approach from [this project video](https://youtu.be/ccNBdV9ppuA):

1. MediaPipe detects and crops the hand
2. A Keras CNN classifies the cropped hand (A–Z)
3. Live webcam / uploaded image → text

## Train

From the project root:

```bash
python3 cnn_sign_translator/prepare_crops.py   # MediaPipe hand crops → data/cnn_sign
python3 cnn_sign_translator/train_model.py
```

Writes `models/cnn_sign_model.h5` and `models/cnn_sign_labels.json`.

## Live

When the model exists, Translate uses `/api/cnn-detect` automatically.
You can also POST an image to `/api/cnn-predict`.
