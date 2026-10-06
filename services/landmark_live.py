"""Live sign socket: MediaPipe landmarks in, an ASL letter out.

The browser keeps the camera. It sends hand landmarks as JSON text frames.
This session checks the shape, keeps a 30-frame sequence, and answers on the
same socket with the pretrained ASL alphabet model.
"""

import json
import math
import os

from services.asl_alphabet import load_asl_model
from services.signspeak_live import read_frame, write_frame

POINTS = 21
MAX_HANDS = 2
WRIST = 0
MIDDLE_MCP = 9
DEFAULT_SEQUENCE = 30
MAX_MESSAGE = 64_000


def sequence_length():
    raw = os.environ.get("LANDMARK_SEQUENCE", str(DEFAULT_SEQUENCE))
    try:
        value = int(raw)
    except (TypeError, ValueError):
        value = DEFAULT_SEQUENCE
    if value < 8:
        return 8
    if value > 120:
        return 120
    return value


def confidence_threshold():
    raw = os.environ.get("CONFIDENCE_THRESHOLD", "0.60")
    try:
        value = float(raw)
    except (TypeError, ValueError):
        value = 0.60
    if value < 0:
        return 0.0
    if value > 1:
        return 1.0
    return value


class SignModel:
    """Stand-in used when the alphabet weights cannot be loaded."""

    name = "none"

    def ready(self):
        return False

    def predict(self, window):
        return None


def load_model():
    model = load_asl_model()
    if model.ready():
        return model
    return SignModel()


def landmark_status():
    model = load_asl_model()
    ready = model.ready()
    status = {
        "socket": "/api/live-landmarks",
        "modelLoaded": ready,
        "model": model.name if ready else None,
        "sequence": model.sequence if ready else sequence_length(),
        "hands": MAX_HANDS,
        "points": POINTS,
    }
    if not ready and model.error:
        status["detail"] = model.error
    return status


def _finite(value, low, high):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = float(value)
    if not math.isfinite(number) or number < low or number > high:
        return None
    return number


def _point(raw):
    if isinstance(raw, dict):
        x = _finite(raw.get("x"), -2, 2)
        y = _finite(raw.get("y"), -2, 2)
        z = _finite(raw.get("z", 0), -5, 5)
    elif isinstance(raw, (list, tuple)) and len(raw) >= 2:
        x = _finite(raw[0], -2, 2)
        y = _finite(raw[1], -2, 2)
        z = _finite(raw[2] if len(raw) > 2 else 0, -5, 5)
    else:
        return None
    if x is None or y is None or z is None:
        return None
    return (x, y, z)


def _hand(raw):
    if not isinstance(raw, list) or len(raw) != POINTS:
        raise ValueError("Each hand needs 21 landmarks.")
    points = []
    for item in raw:
        point = _point(item)
        if point is None:
            raise ValueError("A landmark coordinate is missing or out of range.")
        points.append(point)
    return points


def parse_message(payload):
    """Return ('reset', None), ('idle', None), or ('frame', hands)."""
    if len(payload) > MAX_MESSAGE:
        raise ValueError("Landmark message is too large.")
    try:
        data = json.loads(payload.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise ValueError("Landmark message must be JSON.")
    if not isinstance(data, dict):
        raise ValueError("Landmark message must be an object.")
    kind = str(data.get("type") or "").strip().lower()
    if kind in {"reset", "end"}:
        return "reset", None, None
    hands = data.get("hands")
    if not isinstance(hands, list):
        raise ValueError("A hands array is required.")
    if len(hands) == 0:
        return "idle", None, None
    if len(hands) > MAX_HANDS:
        raise ValueError("At most two hands.")
    labels = data.get("labels")
    if not isinstance(labels, list):
        labels = []
    labels = [str(item)[:16] for item in labels[:MAX_HANDS]]
    parsed = [_hand(hand) for hand in hands]
    padded = labels + [""] * (len(parsed) - len(labels))
    pairs = sorted(zip(parsed, padded), key=lambda pair: pair[0][WRIST][0])
    parsed = [pair[0] for pair in pairs]
    labels = [pair[1] for pair in pairs]
    return "frame", parsed, labels


def _distance(a, b):
    return math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)


def normalize_hand(points):
    """Wrist-centred landmarks, scaled by palm size so position in frame drops out."""
    wrist = points[WRIST]
    scale = _distance(wrist, points[MIDDLE_MCP])
    if scale < 1e-6:
        scale = 1.0
    values = []
    for x, y, z in points:
        values.append((x - wrist[0]) / scale)
        values.append((y - wrist[1]) / scale)
        values.append((z - wrist[2]) / scale)
    return values


def raw_hand_keypoints(hands, labels=None):
    """63 raw x/y/z values for the right hand, matching the alphabet model."""
    labels = labels or []
    chosen = None
    for index, hand in enumerate(hands or []):
        label = labels[index] if index < len(labels) else ""
        if str(label).strip().lower() == "right":
            chosen = hand
            break
    if chosen is None and hands:
        chosen = hands[0]
    if chosen is None:
        return [0.0] * (POINTS * 3)
    values = []
    for x, y, z in chosen:
        values.extend((x, y, z))
    return values


def frame_vector(hands):
    """Two hands, left-to-right by wrist, missing hand padded with zeros."""
    ordered = list(hands[:MAX_HANDS])
    while len(ordered) < MAX_HANDS:
        ordered.append(None)
    present = []
    values = []
    for hand in ordered:
        if hand is None:
            present.append(0.0)
            values.extend([0.0] * (POINTS * 3))
        else:
            present.append(1.0)
            values.extend(normalize_hand(hand))
    return present + values


class Session:
    def __init__(self, model=None, length=None):
        self.model = model if model is not None else load_model()
        if length is not None:
            self.length = length
        elif getattr(self.model, "sequence", None):
            self.length = self.model.sequence
        else:
            self.length = sequence_length()
        self.raw = bool(getattr(self.model, "raw_landmarks", False))
        self.window = []
        self.filled_note = False
        self.last_sign = None

    def ready_message(self):
        return {
            "type": "ready",
            "modelLoaded": self.model.ready(),
            "sequence": self.length,
            "hands": MAX_HANDS,
            "points": POINTS,
        }

    def push(self, payload):
        kind, hands, labels = parse_message(payload)
        if kind in {"reset", "idle"}:
            had_frames = bool(self.window)
            self.window = []
            self.filled_note = False
            self.last_sign = None
            if kind == "reset" or had_frames:
                return {"type": "idle"}
            return None
        vector = raw_hand_keypoints(hands, labels) if self.raw else frame_vector(hands)
        self.window.append(vector)
        if len(self.window) > self.length:
            self.window = self.window[-self.length:]
        if len(self.window) < self.length:
            return None
        if not self.model.ready():
            if self.filled_note:
                return None
            self.filled_note = True
            return {
                "type": "waiting_model",
                "frames": len(self.window),
                "modelLoaded": False,
            }
        prediction = self.model.predict(self.window)
        if not prediction:
            return None
        sign = str(prediction.get("sign") or "").strip()
        confidence = prediction.get("confidence")
        if not sign or not isinstance(confidence, (int, float)):
            return None
        if isinstance(confidence, bool):
            return None
        confidence = float(confidence)
        if confidence < confidence_threshold() or sign == self.last_sign:
            return None
        self.last_sign = sign
        message = {
            "type": "prediction",
            "sign": sign,
            "confidence": round(confidence, 4),
        }
        label = prediction.get("label")
        if isinstance(label, str) and label.strip():
            message["label"] = label.strip()
        return message


def serve(reader, send, model=None):
    """Read landmark frames from the browser socket and write JSON replies."""
    session = Session(model=model)
    write_frame(send, 1, json.dumps(session.ready_message()), mask=False)
    try:
        while True:
            opcode, payload = read_frame(reader)
            if opcode == 8:
                break
            if opcode == 9:
                write_frame(send, 10, payload, mask=False)
                continue
            if opcode != 1 or not payload:
                continue
            try:
                message = session.push(payload)
            except ValueError as exc:
                message = {"type": "error", "message": str(exc)}
            if message:
                write_frame(send, 1, json.dumps(message), mask=False)
    except (EOFError, OSError, ValueError):
        pass
    finally:
        try:
            write_frame(send, 8, b"", mask=False)
        except OSError:
            pass
