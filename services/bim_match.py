"""Landmark template matching for filmed BIM signs.

Each sign is a short sequence of hand poses taken from its reference video.
A live window of webcam landmarks is aligned against every template with a
subsequence DTW, so a sign can start anywhere in the window and run at a
different speed. Features are normalised to the signer's shoulders and to
hand size, so camera distance and framing do not matter. Mirrored templates
cover left-handed signers.
"""

from __future__ import print_function

import json
import os
from collections import deque

import numpy as np

from services.bim_tracker import HAND_DIM, KP_DIM, POSE_DIM

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATE_PATH = os.path.join(ROOT, "models", "bim_templates.npz")
META_PATH = os.path.join(ROOT, "models", "bim_templates.json")

GRID_DT = 0.1
FEATURE_DIM = 2 * 44

SHAPE_W = 0.55
POS_W = 2.0
SIZE_W = 0.8
PRESENT_W = 1.2

STEP_PENALTY = 0.12
STATIC_MOTION_W = 2.0
SETTLE_GAP = 0.25
SETTLE_MOTION = 0.2
COMMIT_HOLD = 0.45
IDLE_AFTER = 1.8
RECENT_END = 8
MAX_QUERY = 56
MIN_QUERY = 6
MAX_GAP_FILL = 0.45

DEFAULTS = {"tau": 2.2, "ratio": 1.1}

_SWAP = np.concatenate([np.arange(44, 88), np.arange(0, 44)])
_NOSE = 0
_L_SHOULDER = 11
_R_SHOULDER = 12


def _reference(kp_seq):
    """Median shoulder centre + width of a window; None if the pose was never seen."""
    pose = kp_seq[:, :POSE_DIM].reshape(len(kp_seq), 33, 4)
    left = pose[:, _L_SHOULDER]
    right = pose[:, _R_SHOULDER]
    ok = (left[:, 3] > 0.3) & (right[:, 3] > 0.3)
    if not np.any(ok):
        return np.array([0.5, 0.55], dtype=np.float32), 0.35
    centre = (left[ok, :2] + right[ok, :2]) / 2.0
    width = np.linalg.norm(left[ok, :2] - right[ok, :2], axis=1)
    return np.median(centre, axis=0), float(max(np.median(width), 0.06))


def _hand_features(hand, origin, scale):
    pts = hand.reshape(21, 3)[:, :2]
    wrist = pts[0]
    palm = float(np.linalg.norm(pts[9] - wrist))
    palm = max(palm, 1e-3)
    shape = ((pts[1:] - wrist) / palm).ravel()
    centre = (pts[0] + pts[9]) / 2.0
    pos = (centre - origin) / scale
    size = palm / scale
    return np.concatenate([[PRESENT_W], SHAPE_W * shape, POS_W * pos, [SIZE_W * size * 4.0]]).astype(np.float32)


def sequence_features(kp_seq, mirror=False):
    """(T, 258) keypoints -> (T, 88) features."""
    kp_seq = np.asarray(kp_seq, dtype=np.float32)
    origin, scale = _reference(kp_seq)
    out = np.zeros((len(kp_seq), FEATURE_DIM), dtype=np.float32)
    for index, kp in enumerate(kp_seq):
        left = kp[POSE_DIM : POSE_DIM + HAND_DIM]
        right = kp[POSE_DIM + HAND_DIM :]
        if mirror:
            left, right = _flip_x(right), _flip_x(left)
        if np.any(left):
            out[index, :44] = _hand_features(left, _o(origin, mirror), scale)
        if np.any(right):
            out[index, 44:] = _hand_features(right, _o(origin, mirror), scale)
    return out


def _flip_x(hand):
    flipped = hand.reshape(21, 3).copy()
    flipped[:, 0] = 1.0 - flipped[:, 0]
    return flipped.ravel()


def _o(origin, mirror):
    if not mirror:
        return origin
    return np.array([1.0 - origin[0], origin[1]], dtype=np.float32)


def _fill_gaps(times, feats):
    """Interpolate hand slots across short detection dropouts."""
    feats = feats.copy()
    for lo, hi in ((0, 44), (44, 88)):
        present = feats[:, lo] > 0
        idx = np.flatnonzero(present)
        if len(idx) < 2:
            continue
        for a, b in zip(idx[:-1], idx[1:]):
            if b - a > 1 and times[b] - times[a] <= MAX_GAP_FILL:
                for k in range(a + 1, b):
                    w = (times[k] - times[a]) / max(times[b] - times[a], 1e-6)
                    feats[k, lo:hi] = (1 - w) * feats[a, lo:hi] + w * feats[b, lo:hi]
    return feats


def to_grid(times, feats):
    """Resample to a fixed rate and keep only frames where a hand is visible."""
    times = np.asarray(times, dtype=np.float64)
    if len(times) == 0:
        return np.zeros((0, FEATURE_DIM), dtype=np.float32)
    feats = _fill_gaps(times, feats)
    grid = np.arange(times[0], times[-1] + 1e-6, GRID_DT)
    nearest = np.abs(grid[:, None] - times[None, :]).argmin(axis=1)
    sampled = feats[nearest]
    visible = (sampled[:, 0] > 0) | (sampled[:, 44] > 0)
    return sampled[visible]


def _tail_motion(query, frames=5):
    """How much the hands moved over the last few frames (held poses move little)."""
    tail = query[-frames:]
    if len(tail) < 2:
        return 0.0
    total = 0.0
    for lo in (0, 44):
        both = (tail[1:, lo] > 0) & (tail[:-1, lo] > 0)
        if not np.any(both):
            continue
        moved = np.abs(np.diff(tail[:, lo + 41 : lo + 43], axis=0)).sum(axis=1)
        total += float(moved[both].mean())
    return total


def _dtw(template, query):
    """Subsequence DTW; returns the best cost with the match ending near the end of the query."""
    cost = np.sqrt(((template[:, None, :] - query[None, :, :]) ** 2).sum(axis=2))
    swapped = query[:, _SWAP]
    cost = np.minimum(cost, np.sqrt(((template[:, None, :] - swapped[None, :, :]) ** 2).sum(axis=2)))
    m, n = cost.shape
    big = 1e9
    prev = cost[0].copy()
    for i in range(1, m):
        diag = np.concatenate([[big], prev[:-1]])
        skip = np.concatenate([[big, big], prev[:-2]]) if n > 1 else np.full(n, big)
        stay = prev
        best = np.minimum(np.minimum(diag, skip + STEP_PENALTY), stay + STEP_PENALTY)
        prev = cost[i] + best
    tail = prev[max(0, n - RECENT_END) :]
    return float(tail.min() / m)


class TemplateBank(object):
    """Signs with one or more reference variants each (sampling phases of the same clip)."""

    def __init__(self, ids, labels, templates, mirrored, owners, meta):
        self.ids = ids
        self.labels = labels
        self.templates = templates
        self.mirrored = mirrored
        self.owners = np.asarray(owners, dtype=np.int64)
        self.meta = meta
        self.static = [bool(np.allclose(t[0], t[-1])) for t in templates]

    @property
    def tau(self):
        return float(self.meta.get("tau", DEFAULTS["tau"]))

    @property
    def ratio(self):
        return float(self.meta.get("ratio", DEFAULTS["ratio"]))

    def score(self, query):
        """Distance to every sign (lower is better), min over normal/mirrored."""
        out = np.full(len(self.ids), np.inf)
        if len(query) < MIN_QUERY:
            return out
        query = query[-MAX_QUERY:]
        motion = _tail_motion(query)
        for index in range(len(self.templates)):
            direct = _dtw(self.templates[index], query)
            flipped = _dtw(self.mirrored[index], query) * 1.04
            value = min(direct, flipped)
            if self.static[index]:
                value += STATIC_MOTION_W * motion
            owner = self.owners[index]
            if value < out[owner]:
                out[owner] = value
        return out

    def rank(self, query, top=5):
        scores = self.score(query)
        order = np.argsort(scores)[:top]
        return [(self.ids[i], float(scores[i])) for i in order if np.isfinite(scores[i])]


_bank = None
_bank_error = None


def save_bank(ids, labels, templates, mirrored, owners, meta):
    flat = np.concatenate(templates + mirrored).astype(np.float32)
    lengths = np.array([len(t) for t in templates], dtype=np.int32)
    np.savez_compressed(
        TEMPLATE_PATH, flat=flat, lengths=lengths, owners=np.asarray(owners, dtype=np.int32)
    )
    payload = dict(meta)
    payload["ids"] = ids
    payload["labels"] = labels
    with open(META_PATH, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)


def load_bank(force=False):
    global _bank, _bank_error
    if _bank is not None and not force:
        return _bank
    if not (os.path.exists(TEMPLATE_PATH) and os.path.exists(META_PATH)):
        _bank_error = "Run scripts/build_bim_templates.py to create the sign templates."
        return None
    try:
        data = np.load(TEMPLATE_PATH, allow_pickle=False)
        with open(META_PATH, "r", encoding="utf-8") as handle:
            meta = json.load(handle)
        lengths = data["lengths"].tolist()
        flat = data["flat"]
        total = sum(lengths)
        templates, mirrored = [], []
        offset = 0
        for n in lengths:
            templates.append(flat[offset : offset + n])
            mirrored.append(flat[total + offset : total + offset + n])
            offset += n
        _bank = TemplateBank(
            meta["ids"], meta.get("labels", {}), templates, mirrored, data["owners"].tolist(), meta
        )
        _bank_error = None
    except Exception as exc:
        _bank = None
        _bank_error = "Could not load sign templates: " + type(exc).__name__
    return _bank


def status():
    bank = load_bank()
    return {
        "loaded": bank is not None,
        "signs": len(bank.ids) if bank else 0,
        "detail": None if bank else _bank_error,
    }


class MatchSession(object):
    """Rolling live matcher for one camera connection."""

    def __init__(self, bank):
        self.bank = bank
        self.frames = deque(maxlen=90)
        self.pending = None
        self.last_commit = None
        self.last_commit_at = -99.0
        self.window_start = -1.0
        self.count = 0
        self.last_hand_at = -99.0
        self.ready_again = True

    def reset(self):
        self.frames.clear()
        self.pending = None
        self.last_commit = None
        self.window_start = -1.0
        self.ready_again = True

    def _query(self):
        rows = [(t, kp) for (t, kp) in self.frames if t >= self.window_start]
        if len(rows) < MIN_QUERY:
            return np.zeros((0, FEATURE_DIM), dtype=np.float32)
        times = [t for t, _ in rows]
        kps = np.stack([kp for _, kp in rows])
        return to_grid(times, sequence_features(kps))

    def add(self, t, kp):
        """Feed one frame; returns a result dict."""
        has_hands = bool(np.any(kp[POSE_DIM:]))
        self.frames.append((t, kp))
        self.count += 1
        if has_hands:
            self.last_hand_at = t
        elif t - self.last_hand_at > 0.8 and not self.ready_again:
            self.ready_again = True
            self.pending = None
        result = {"no_hands": not has_hands, "top": [], "commit": None}
        if t - self.last_hand_at > IDLE_AFTER:
            return result
        if self.count % 2:
            return result
        query = self._query()
        if len(query) < MIN_QUERY:
            return result
        ranked = self.bank.rank(query, top=4)
        result["top"] = ranked
        if len(ranked) < 2:
            return result
        (best_id, best), (_second_id, second) = ranked[0], ranked[1]
        confident = best <= self.bank.tau and (second / max(best, 1e-6)) >= self.bank.ratio
        settled = (t - self.last_hand_at >= SETTLE_GAP) or _tail_motion(query, 4) < SETTLE_MOTION
        if not (confident and settled):
            self.pending = None
            return result
        if self.pending is None or self.pending[0] != best_id:
            self.pending = (best_id, t)
            return result
        if t - self.pending[1] < COMMIT_HOLD:
            return result
        repeat = best_id == self.last_commit and (not self.ready_again and t - self.last_commit_at < 2.5)
        if repeat:
            return result
        self.last_commit = best_id
        self.last_commit_at = t
        self.ready_again = False
        self.window_start = t
        self.pending = None
        result["commit"] = {
            "id": best_id,
            "distance": best,
            "second": second,
            "confidence": confidence_from(best, second, self.bank.tau),
        }
        return result


def confidence_from(best, second, tau):
    closeness = max(0.0, 1.0 - best / max(tau, 1e-6))
    margin = min(1.0, max(0.0, (second / max(best, 1e-6) - 1.0) / 0.5))
    return float(min(0.99, 0.35 + 0.35 * closeness + 0.3 * margin))
