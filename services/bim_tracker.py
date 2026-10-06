"""Pose + hand landmark tracker shared by template extraction and live matching.

Uses the MediaPipe Hands solution for the hands (much higher recall than the
Holistic hand branch on poorly lit video) and the Pose solution for the
shoulder reference. Both run on a contrast-enhanced frame so filmed reference
clips and live webcam frames go through exactly the same path.

Output per frame is a 258-dim vector: pose(33x4) + left hand(21x3) + right
hand(21x3), where "left"/"right" are the signer's own hands (anatomical).
"""

from __future__ import print_function

import numpy as np

POSE_DIM = 132
HAND_DIM = 63
KP_DIM = POSE_DIM + 2 * HAND_DIM

_mp = None


def _mediapipe():
    global _mp
    if _mp is None:
        import mediapipe as mp

        _mp = mp
    return _mp


def enhance(frame_bgr):
    import cv2

    lab = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2LAB)
    l_chan, a_chan, b_chan = cv2.split(lab)
    l_chan = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8)).apply(l_chan)
    return cv2.cvtColor(cv2.merge([l_chan, a_chan, b_chan]), cv2.COLOR_LAB2BGR)


def _flat_hand(hand):
    return np.array([[p.x, p.y, p.z] for p in hand.landmark], dtype=np.float32).ravel()


class LandmarkTracker(object):
    def __init__(self, hand_confidence=0.3):
        mp = _mediapipe()
        self._hands = mp.solutions.hands.Hands(
            static_image_mode=False,
            max_num_hands=2,
            model_complexity=1,
            min_detection_confidence=hand_confidence,
            min_tracking_confidence=hand_confidence,
        )
        self._pose = mp.solutions.pose.Pose(
            static_image_mode=False,
            model_complexity=1,
            min_detection_confidence=0.4,
            min_tracking_confidence=0.4,
        )

    def close(self):
        for solution in (self._hands, self._pose):
            try:
                solution.close()
            except Exception:
                pass

    def process(self, frame_bgr):
        """Return a 258-dim keypoint vector (zeros where nothing was found)."""
        import cv2

        rgb = cv2.cvtColor(enhance(frame_bgr), cv2.COLOR_BGR2RGB)
        rgb.flags.writeable = False

        out = np.zeros(KP_DIM, dtype=np.float32)
        pose = self._pose.process(rgb)
        if pose.pose_landmarks:
            out[:POSE_DIM] = np.array(
                [[p.x, p.y, p.z, p.visibility] for p in pose.pose_landmarks.landmark],
                dtype=np.float32,
            ).ravel()

        found = self._hands.process(rgb)
        if not found.multi_hand_landmarks:
            return out

        hands = []
        for index, landmarks in enumerate(found.multi_hand_landmarks):
            label = None
            score = 0.0
            if found.multi_handedness and index < len(found.multi_handedness):
                top = found.multi_handedness[index].classification[0]
                label = top.label
                score = float(top.score)
            hands.append((_flat_hand(landmarks), label, score))

        # Hands assumes a mirrored selfie, so its "Left" is the signer's right
        # hand when the frame is not mirrored (as ours are).
        left_slot = POSE_DIM
        right_slot = POSE_DIM + HAND_DIM
        if len(hands) == 1:
            vec, label, _score = hands[0]
            slot = right_slot if label == "Left" else left_slot
            out[slot : slot + HAND_DIM] = vec
        else:
            hands.sort(key=lambda item: item[0][0])
            # Smaller x is image-left, which is the signer's right hand.
            out[right_slot : right_slot + HAND_DIM] = hands[0][0]
            out[left_slot : left_slot + HAND_DIM] = hands[1][0]
        return out
