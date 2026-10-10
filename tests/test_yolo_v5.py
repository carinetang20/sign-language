import unittest
from unittest import mock

from services import yolo_v5


class YoloV5StatusTest(unittest.TestCase):
    def test_missing_weights_are_not_loaded(self):
        with mock.patch.object(yolo_v5, "_model", None), mock.patch.object(
            yolo_v5, "weights_path", return_value=yolo_v5.ROOT / "models" / "missing-yolov5.pt"
        ):
            yolo_v5._error = None
            info = yolo_v5.status()
        self.assertFalse(info["loaded"])
        self.assertIn("train_yolov5_bim.py", info["detail"])

    def test_pack_normalizes_malay_class_and_box(self):
        item = yolo_v5._pack([10, 20, 110, 220], 0.81, 0, {0: "terima_kasih"}, 200, 400)
        self.assertEqual(item["sign"], "thank_you")
        self.assertEqual(item["label"], "Thank you")
        self.assertAlmostEqual(item["x"], 0.05, places=3)
        self.assertAlmostEqual(item["w"], 0.5, places=3)


if __name__ == "__main__":
    unittest.main()
