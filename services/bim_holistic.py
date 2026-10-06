"""MediaPipe Holistic landmark extraction (bimsigner-compatible).

Produces the same 1662-dim vectors as Andersonnn7788/bimsigner:
pose(132) + face(1404) + left_hand(63) + right_hand(63), with face zeroed.
"""

from __future__ import print_function

import logging

import cv2
import numpy as np

logger = logging.getLogger(__name__)

_mp = None
_Holistic = None


def _ensure_mediapipe():
    global _mp, _Holistic
    if _Holistic is not None:
        return
    import mediapipe as mp

    _mp = mp
    _Holistic = mp.solutions.holistic.Holistic


class HolisticDetector(object):
    """Per-connection MediaPipe Holistic wrapper (matches bimsigner)."""

    def __init__(self):
        _ensure_mediapipe()
        self._holistic = _Holistic(
            min_detection_confidence=0.2,
            min_tracking_confidence=0.2,
        )

    def process_frame(self, jpeg_bytes):
        """Return (keypoints[1662], has_hands)."""
        buf = np.frombuffer(jpeg_bytes, dtype=np.uint8)
        frame = cv2.imdecode(buf, cv2.IMREAD_COLOR)
        if frame is None:
            return np.zeros(1662, dtype=np.float32), False

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        rgb.flags.writeable = False
        results = self._holistic.process(rgb)

        has_lh = results.left_hand_landmarks is not None
        has_rh = results.right_hand_landmarks is not None
        has_hands = has_lh or has_rh
        keypoints = self._extract_keypoints(results)
        keypoints[132:1536] = 0.0
        return keypoints, has_hands

    def close(self):
        try:
            self._holistic.close()
        except Exception:
            pass

    @staticmethod
    def _extract_keypoints(results):
        pose = (
            np.array(
                [[r.x, r.y, r.z, r.visibility] for r in results.pose_landmarks.landmark]
            ).flatten()
            if results.pose_landmarks
            else np.zeros(33 * 4)
        )
        face = (
            np.array(
                [[r.x, r.y, r.z] for r in results.face_landmarks.landmark]
            ).flatten()
            if results.face_landmarks
            else np.zeros(468 * 3)
        )
        lh = (
            np.array(
                [[r.x, r.y, r.z] for r in results.left_hand_landmarks.landmark]
            ).flatten()
            if results.left_hand_landmarks
            else np.zeros(21 * 3)
        )
        rh = (
            np.array(
                [[r.x, r.y, r.z] for r in results.right_hand_landmarks.landmark]
            ).flatten()
            if results.right_hand_landmarks
            else np.zeros(21 * 3)
        )
        return np.concatenate([pose, face, lh, rh]).astype(np.float32)
