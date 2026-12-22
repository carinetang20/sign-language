"""Shared temporal majority vote for live letter detectors."""

from __future__ import print_function

from collections import Counter, deque


class LetterVote(object):
    def __init__(self, window=7, need=4):
        self.window = max(3, int(window))
        self.need = max(2, int(need))
        self.buf = deque(maxlen=self.window)
        self.locked = None
        self.locked_conf = 0.0

    def push(self, sign, confidence=0.0):
        label = str(sign or "").strip().upper()
        if not label:
            self.buf.append(None)
        else:
            self.buf.append((label, float(confidence or 0.0)))

        counts = Counter()
        conf_sum = {}
        for item in self.buf:
            if not item:
                continue
            letter, conf = item
            counts[letter] += 1
            conf_sum[letter] = conf_sum.get(letter, 0.0) + conf

        if not counts:
            self.locked = None
            self.locked_conf = 0.0
            return None

        letter, votes = counts.most_common(1)[0]
        # Keep the current lock if it is still competitive (avoids flicker).
        if self.locked and counts.get(self.locked, 0) >= self.need - 1:
            if self.locked == letter or counts.get(self.locked, 0) >= votes:
                letter = self.locked
                votes = counts[letter]

        if votes < self.need:
            return None

        avg_conf = conf_sum[letter] / float(votes)
        self.locked = letter
        self.locked_conf = avg_conf
        return {"sign": letter, "label": letter, "confidence": avg_conf, "votes": votes}
