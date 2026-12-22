"""ASL fingerspelling helpers: motion letters J/Z and static shape hints."""

from __future__ import print_function

from collections import deque

# MediaPipe hand landmark indices.
THUMB_TIP = 4
INDEX_TIP = 8
INDEX_PIP = 6
MIDDLE_TIP = 12
RING_TIP = 16
PINKY_TIP = 20
WRIST = 0


def _pts(hand_landmarks):
    return [(p.x, p.y, p.z) for p in hand_landmarks.landmark]


def _dist(a, b):
    return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5


class MotionTracker(object):
    """Track fingertip paths to recognize motion letters J and Z."""

    def __init__(self, length=18):
        self.pinky = deque(maxlen=length)
        self.index = deque(maxlen=length)

    def clear(self):
        self.pinky.clear()
        self.index.clear()

    def update(self, hand_landmarks):
        pts = _pts(hand_landmarks)
        self.pinky.append(pts[PINKY_TIP][:2])
        self.index.append(pts[INDEX_TIP][:2])
        return self.guess(pts)

    def guess(self, pts=None):
        j = self._score_j()
        z = self._score_z()
        # Prefer clear motion over static shape for J/Z.
        if j >= 0.55 and j >= z:
            return {"sign": "J", "label": "J", "confidence": min(0.95, j), "source": "motion-j"}
        if z >= 0.55 and z > j:
            return {"sign": "Z", "label": "Z", "confidence": min(0.95, z), "source": "motion-z"}
        if pts is not None:
            shape = static_shape_hint(pts)
            if shape:
                return shape
        return None

    def _score_j(self):
        if len(self.pinky) < 10:
            return 0.0
        xs = [p[0] for p in self.pinky]
        ys = [p[1] for p in self.pinky]
        dx = xs[-1] - xs[0]
        dy = ys[-1] - ys[0]
        # J: pinky tip sweeps sideways while dropping (hook path).
        side = abs(dx)
        drop = dy  # y grows downward in image space
        if side < 0.045 or drop < 0.02:
            return 0.0
        # Penalize pure vertical/horizontal noise.
        score = 0.35 + min(0.45, side * 4.0) + min(0.25, drop * 3.0)
        return min(0.95, score)

    def _score_z(self):
        if len(self.index) < 12:
            return 0.0
        xs = [p[0] for p in self.index]
        ys = [p[1] for p in self.index]
        # Z: left→right, then diagonal down-left, then left→right.
        n = len(xs)
        a = max(range(0, n // 3), key=lambda i: xs[i]) if n >= 9 else 0
        # Use thirds of the path.
        t1 = xs[: n // 3]
        t2 = xs[n // 3 : 2 * n // 3]
        t3 = xs[2 * n // 3 :]
        y1 = ys[: n // 3]
        y2 = ys[n // 3 : 2 * n // 3]
        y3 = ys[2 * n // 3 :]
        if not (t1 and t2 and t3):
            return 0.0
        right1 = t1[-1] - t1[0]
        diag_x = t2[-1] - t2[0]
        diag_y = y2[-1] - y2[0]
        right3 = t3[-1] - t3[0]
        # Expect two rightward strokes and a down-left diagonal.
        if right1 < 0.03 or right3 < 0.03 or diag_x > -0.015 or diag_y < 0.015:
            return 0.0
        score = 0.4 + min(0.25, right1 * 3) + min(0.2, right3 * 3) + min(0.2, diag_y * 3)
        return min(0.95, score)


def static_shape_hint(pts):
    """Cheap geometry check for a few easy static letters when models disagree."""
    wrist = pts[WRIST]
    thumb = pts[THUMB_TIP]
    index = pts[INDEX_TIP]
    middle = pts[MIDDLE_TIP]
    ring = pts[RING_TIP]
    pinky = pts[PINKY_TIP]
    index_up = index[1] < wrist[1] - 0.05 and _dist(index, pts[INDEX_PIP]) > 0.03
    middle_up = middle[1] < wrist[1] - 0.05
    ring_up = ring[1] < wrist[1] - 0.04
    pinky_up = pinky[1] < wrist[1] - 0.04
    # L: index up + thumb out
    if index_up and not middle_up and not ring_up and not pinky_up and thumb[0] < index[0] - 0.04:
        return {"sign": "L", "label": "L", "confidence": 0.58, "source": "shape-l"}
    # I: only pinky up
    if pinky_up and not index_up and not middle_up and not ring_up:
        return {"sign": "I", "label": "I", "confidence": 0.56, "source": "shape-i"}
    # V: index + middle up and separated
    if index_up and middle_up and not ring_up and not pinky_up and _dist(index, middle) > 0.045:
        return {"sign": "V", "label": "V", "confidence": 0.56, "source": "shape-v"}
    # W: three fingers up
    if index_up and middle_up and ring_up and not pinky_up:
        return {"sign": "W", "label": "W", "confidence": 0.55, "source": "shape-w"}
    # Y: thumb + pinky
    if pinky_up and not index_up and not middle_up and abs(thumb[0] - wrist[0]) > 0.05:
        return {"sign": "Y", "label": "Y", "confidence": 0.55, "source": "shape-y"}
    return None


def hand_xyz_vector(hand_landmarks):
    """Flat 63-vector (x,y,z) for the ASL alphabet LSTM."""
    values = []
    for p in hand_landmarks.landmark:
        values.extend((float(p.x), float(p.y), float(p.z)))
    return values
