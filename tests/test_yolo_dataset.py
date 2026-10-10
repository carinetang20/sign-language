import unittest
import numpy as np

from services.bim_tracker import HAND_DIM, POSE_DIM
from scripts.build_yolo_bim_dataset import box_from_keypoints, class_from_stem


class YoloDatasetTest(unittest.TestCase):
    def test_class_from_stem_skips_letters_via_prefix(self):
        self.assertEqual(class_from_stem("bim-thank-you"), "thank_you")
        self.assertEqual(class_from_stem("bim-aku"), "i")

    def test_box_from_hand_landmarks(self):
        kp = np.zeros(POSE_DIM + 2 * HAND_DIM, dtype=np.float32)
        hand = np.zeros((21, 3), dtype=np.float32)
        xs = np.linspace(0.30, 0.50, 21)
        ys = np.linspace(0.40, 0.70, 21)
        hand[:, 0] = xs
        hand[:, 1] = ys
        kp[POSE_DIM : POSE_DIM + HAND_DIM] = hand.ravel()
        box = box_from_keypoints(kp, pad=0.2)
        self.assertIsNotNone(box)
        cx, cy, w, h = box
        self.assertTrue(0.2 < cx < 0.6)
        self.assertTrue(0.15 < w < 0.7)
        self.assertTrue(0.2 < h < 0.8)

    def test_empty_keypoints_have_no_box(self):
        kp = np.zeros(POSE_DIM + 2 * HAND_DIM, dtype=np.float32)
        self.assertIsNone(box_from_keypoints(kp))


if __name__ == "__main__":
    unittest.main()
