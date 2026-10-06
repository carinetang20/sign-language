"""Build the BIM landmark template bank from cached video landmarks.

Run scripts/extract_bim_landmarks.py first. This writes models/bim_templates.npz
and models/bim_templates.json, then simulates webcam conditions (speed changes,
dropouts, jitter, framing changes, idle lead-in) against the bank to choose the
accept thresholds and report per-sign accuracy.

Usage:  python3 scripts/build_bim_templates.py [--seed N]
"""

from __future__ import print_function

import os
import re
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from services import bim_match  # noqa: E402
from services.bim_tracker import HAND_DIM, POSE_DIM  # noqa: E402

CACHE_DIR = os.path.join(ROOT, "dataset", "landmarks", "templates")
VOCAB_JS = os.path.join(ROOT, "web", "data", "bim-vocabulary.js")
STILL_FRAMES = 7
_ROW = re.compile(r"\{\s*id:\s*'([A-Z0-9_]+)',\s*src:\s*'([^']+)',\s*label:\s*'((?:[^'\\]|\\.)*)'")


def vocabulary_labels():
    with open(VOCAB_JS, "r", encoding="utf-8") as handle:
        source = handle.read()
    return {sid: label.replace("\\'", "'") for sid, _src, label in _ROW.findall(source) if not sid.startswith("LETTER_")}


def load_raw():
    """sign id -> list of (times, keypoints), one per sampling phase."""
    raw = {}
    for name in sorted(os.listdir(CACHE_DIR)):
        match = re.match(r"^(.+)\.p(\d)\.npy$", name)
        if not match:
            continue
        data = np.load(os.path.join(CACHE_DIR, name))
        if data.ndim != 2 or len(data) == 0:
            continue
        times, kp = data[:, 0].astype(np.float64), data[:, 1:]
        if len(data) == 1:
            times = np.arange(STILL_FRAMES) * 0.1
            kp = np.repeat(kp, STILL_FRAMES, axis=0)
        raw.setdefault(match.group(1), []).append((times, kp))
    return raw


def build(raw):
    ids, templates, mirrored, owners, skipped = [], [], [], [], []
    for sign_id, variants in raw.items():
        added = False
        for times, kp in variants:
            normal = bim_match.to_grid(times, bim_match.sequence_features(kp))
            flipped = bim_match.to_grid(times, bim_match.sequence_features(kp, mirror=True))
            if len(normal) < 4:
                continue
            if not added:
                ids.append(sign_id)
                added = True
            owners.append(len(ids) - 1)
            templates.append(normal)
            mirrored.append(flipped)
        if not added:
            skipped.append(sign_id)
    return ids, templates, mirrored, owners, skipped


def perturb(times, kp, rng):
    """Simulate a different camera and a less tidy signer."""
    kp = kp.copy()
    times = times.copy()

    speed = rng.uniform(0.75, 1.35)
    times = (times - times[0]) * speed

    hand = kp[:, POSE_DIM:].reshape(len(kp), 42, 3)
    pose = kp[:, :POSE_DIM].reshape(len(kp), 33, 4)

    present = np.any(hand != 0, axis=2)

    angle = np.deg2rad(rng.uniform(-8, 8))
    rot = np.array([[np.cos(angle), -np.sin(angle)], [np.sin(angle), np.cos(angle)]], dtype=np.float32)
    for side in range(2):
        block = hand[:, side * 21 : (side + 1) * 21, :2]
        wrist = block[:, :1, :]
        block[:] = (block - wrist) @ rot.T + wrist

    scale = rng.uniform(0.8, 1.3)
    shift = rng.uniform(-0.08, 0.08, size=2).astype(np.float32)
    pose[:, :, :2] = (pose[:, :, :2] - 0.5) * scale + 0.5 + shift
    hand[:, :, :2] = ((hand[:, :, :2] - 0.5) * scale + 0.5 + shift) * present[:, :, None]
    hand[:, :, :2] += rng.normal(0, 0.004, size=hand[:, :, :2].shape).astype(np.float32) * present[:, :, None]

    drop = np.zeros(len(kp), dtype=bool)
    index = 0
    while index < len(kp):
        if rng.random() < 0.12:
            run = rng.integers(1, 6)
            drop[index : index + run] = True
            index += run
        index += 1
    hand[drop] = 0.0

    pose_flat = pose.reshape(len(kp), -1)
    hand_flat = hand.reshape(len(kp), -1)
    kp = np.concatenate([pose_flat, hand_flat], axis=1)

    lead = int(rng.integers(3, 14))
    tail = int(rng.integers(0, 5))
    step = float(np.median(np.diff(times))) if len(times) > 1 else 0.033
    pad_pose = np.repeat(kp[:1].copy(), lead, axis=0)
    pad_pose[:, POSE_DIM:] = 0.0
    pad_tail = np.repeat(kp[-1:].copy(), tail, axis=0)
    pad_tail[:, POSE_DIM:] = 0.0
    kp = np.concatenate([pad_pose, kp, pad_tail], axis=0)
    times = np.concatenate(
        [
            times[0] - step * np.arange(lead, 0, -1),
            times,
            times[-1] + step * np.arange(1, tail + 1),
        ]
    )
    return times, kp


def negatives(raw, rng, count):
    """Windows that are not a trained sign: a held static pose, or two signs spliced mid-way."""
    ids = list(raw.keys())
    out = []
    for _ in range(count):
        a = pick(raw[ids[rng.integers(len(ids))]], rng)
        b = pick(raw[ids[rng.integers(len(ids))]], rng)
        kind = rng.integers(3)
        if kind == 0:
            visible = np.flatnonzero(np.any(a[1][:, POSE_DIM:] != 0, axis=1))
            if len(visible) == 0:
                continue
            frame = a[1][visible[rng.integers(len(visible))]]
            n = int(rng.integers(12, 30))
            times = np.arange(n) * 0.033
            kp = np.repeat(frame[None, :], n, axis=0)
        else:
            ca = a[1][len(a[1]) // 3 : len(a[1]) // 2]
            cb = b[1][len(b[1]) // 2 : 2 * len(b[1]) // 3]
            kp = np.concatenate([ca, cb], axis=0)
            if len(kp) < 8:
                continue
            times = np.arange(len(kp)) * 0.033
        out.append((times.astype(np.float64), kp))
    return out


def pick(variants, rng):
    return variants[int(rng.integers(len(variants)))]


def window_scores(bank, times, kp):
    query = bim_match.to_grid(times, bim_match.sequence_features(kp))
    scores = bank.score(query)
    return scores


def evaluate(bank, raw, rng, trials):
    rows = []
    for sign_id in bank.ids:
        for _ in range(trials):
            times, kp = pick(raw[sign_id], rng)
            t, k = perturb(times, kp, rng)
            scores = window_scores(bank, t, k)
            index = bank.ids.index(sign_id)
            true_d = float(scores[index])
            others = np.delete(scores, index)
            rows.append((sign_id, true_d, float(others.min()), bank.ids[int(np.argmin(scores))]))
    return rows


# The simulation uses the reference signer's own landmarks, so a threshold tuned on it is too
# strict for other signers. These values come from replaying the clips through the live path
# (scripts/test_bim_match_stream.py). Replaying all 78 clips at ratio 1.25 produced one wrong
# sign (LABUAN read as HOSPITAL); at 1.5 there are none, at the cost of one more silent clip.
# Showing nothing is better than showing the wrong word, so the stricter ratio is used.
TAU = 1.6
RATIO = 1.5


def rates(positives, negative_scores, tau, ratio):
    accepted = [r for r in positives if r[1] <= tau and r[2] / max(r[1], 1e-6) >= ratio]
    correct = [r for r in accepted if r[3] == r[0]]
    hit = len(correct) / float(len(positives))
    wrong = (len(accepted) - len(correct)) / float(len(positives))
    fp = 0
    for scores in negative_scores:
        ordered = np.sort(scores)
        if ordered[0] <= tau and ordered[1] / max(ordered[0], 1e-6) >= ratio:
            fp += 1
    return hit, wrong, fp / float(max(len(negative_scores), 1))


def main(argv):
    seed = 7
    if "--seed" in argv:
        seed = int(argv[argv.index("--seed") + 1])
    rng = np.random.default_rng(seed)

    raw = load_raw()
    labels_all = vocabulary_labels()
    ids, templates, mirrored, owners, skipped = build(raw)
    labels = {sid: labels_all.get(sid, sid) for sid in ids}
    for sign_id in skipped:
        print("skipped {0}: no usable hand frames".format(sign_id))
    print(
        "templates: {0} signs, {1} variants, mean {2:.1f} frames".format(
            len(ids), len(templates), np.mean([len(t) for t in templates])
        )
    )

    bim_match.save_bank(ids, labels, templates, mirrored, owners, dict(bim_match.DEFAULTS))
    bank = bim_match.load_bank(force=True)

    usable = {sid: raw[sid] for sid in ids}
    positives = evaluate(bank, usable, rng, trials=4)
    negs = [window_scores(bank, t, k) for t, k in negatives(usable, rng, 160)]

    top1 = np.mean([1.0 if r[3] == r[0] else 0.0 for r in positives])
    print("simulated webcam top-1 (no thresholds): {0:.1%}".format(top1))

    tau, ratio = TAU, RATIO
    hit, wrong, fp = rates(positives, negs, tau, ratio)
    print(
        "thresholds tau={0:.1f} ratio={1:.2f}: correct+accepted {2:.1%}, wrong accepted {3:.1%}, "
        "non-sign accepted {4:.1%}".format(tau, ratio, hit, wrong, fp)
    )

    per_sign = {}
    for sign_id, _true_d, _other_d, guess in positives:
        per_sign.setdefault(sign_id, []).append(guess == sign_id)
    weak = sorted(per_sign.items(), key=lambda kv: np.mean(kv[1]))[:12]
    print("weakest signs: " + ", ".join("{0} {1:.0%}".format(k, np.mean(v)) for k, v in weak))

    confusion = {}
    for sign_id, _t, _o, guess in positives:
        if guess != sign_id:
            confusion[(sign_id, guess)] = confusion.get((sign_id, guess), 0) + 1
    worst = sorted(confusion.items(), key=lambda kv: -kv[1])[:8]
    if worst:
        print("most confused: " + ", ".join("{0}->{1} x{2}".format(a, b, n) for (a, b), n in worst))

    meta = {
        "tau": tau,
        "ratio": ratio,
        "simulatedTop1": round(float(top1), 3),
        "simulatedAccepted": round(float(hit), 3),
        "simulatedWrongAccepted": round(float(wrong), 3),
        "simulatedNonSignAccepted": round(float(fp), 3),
    }
    bim_match.save_bank(ids, labels, templates, mirrored, owners, meta)
    print("saved " + bim_match.TEMPLATE_PATH)


if __name__ == "__main__":
    main(sys.argv[1:])
