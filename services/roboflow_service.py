"""Call the Roboflow hosted inference API and pick the strongest prediction."""

import json
import re
import socket
import ssl
import base64
import urllib.error
import urllib.parse
import urllib.request

try:
    import certifi
except ImportError:  # pragma: no cover
    certifi = None

from config.roboflow import BIM_SIGNS

TIMEOUT_SECONDS = 20
USER_MESSAGES = {
    "invalid_image": "The captured image could not be read. Try again.",
    "not_configured": "The Roboflow model is not configured yet. Add the API key on the server, or turn on demo mode.",
    "invalid_key": "The recognition service rejected the API key. Check the server configuration.",
    "model_missing": "The configured Roboflow model was not found. Check the model name and version.",
    "timeout": "The recognition service took too long to respond. Please try again.",
    "unavailable": "Unable to connect to the recognition service.",
    "no_sign": "No sign detected. Please position your hand clearly in front of the camera.",
    "low_confidence": "Can't detect sign language.",
    "server": "The recognition service had a problem. Please try again.",
}


class RoboflowError(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


def user_message(code):
    return USER_MESSAGES.get(code, USER_MESSAGES["server"])


def looks_like_image(data):
    if not data or len(data) < 32:
        return False
    if data[:3] == b"\xff\xd8\xff":
        return True
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return True
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return True
    return False


def normalize_class(name):
    text = str(name or "").strip().lower().replace("-", "_").replace(" ", "_")
    aliases = {
        "air": "water",
        "aku": "i",
        "al_quran": "quran",
        "angkat_berat": "weightlifting",
        "api": "fire",
        "atlet": "athlete",
        "awak": "you",
        "ayah": "father",
        "banjir": "flood",
        "bawang": "onion",
        "buku": "book",
        "bye": "goodbye",
        "dewan": "hall",
        "gimnastik": "gymnastics",
        "good_bye": "goodbye",
        "good_morning": "morning",
        "helo": "hello",
        "hi": "hello",
        "ibu": "mother",
        "kapal_terbang": "plane",
        "karam": "shipwreck",
        "keluarga": "family",
        "kerajaan": "government",
        "kereta": "car",
        "lidah": "tongue",
        "lihat": "look",
        "maaf": "sorry",
        "madinah": "medina",
        "mahkamah": "court",
        "makan": "food",
        "makanan": "food",
        "mata": "eye",
        "me": "i",
        "memanah": "archery",
        "meninggal_dunia": "passed_away",
        "mereka": "they",
        "mesyuarat": "meeting",
        "muzium": "museum",
        "olimpik": "olympics",
        "pagi": "morning",
        "pendidikan": "education",
        "peratus": "percent",
        "pulau_pinang": "penang",
        "raja": "king",
        "rakyat": "people",
        "rindu": "miss",
        "rumah": "home",
        "sains": "science",
        "saya": "i",
        "sekolah": "school",
        "selamat_pagi": "morning",
        "suntik": "injection",
        "suntik_perubatan": "injection",
        "tahun": "year",
        "tanam": "plant",
        "tandas": "bathroom",
        "tarik": "pull",
        "telefon": "phone",
        "telephone": "phone",
        "telinga": "ear",
        "terima_kasih": "thank_you",
        "thanks": "thank_you",
        "thankyou": "thank_you",
        "toilet": "bathroom",
        "tolak": "push",
        "tolong": "help",
    }
    return aliases.get(text, text)



def label_for(class_name):
    if class_name in BIM_SIGNS:
        return BIM_SIGNS[class_name]
    return str(class_name or "").replace("_", " ").strip().title()


def best_prediction(payload):
    """Return (class_name, confidence) for the highest-confidence prediction."""
    if not isinstance(payload, dict):
        return None, None

    predictions = payload.get("predictions")
    candidates = []
    if isinstance(predictions, list):
        candidates = predictions
    elif isinstance(predictions, dict):
        nested = predictions.get("predictions")
        if isinstance(nested, list):
            candidates = nested

    best_class = None
    best_confidence = -1.0
    for item in candidates:
        if not isinstance(item, dict):
            continue
        raw_name = item.get("class") or item.get("class_name") or item.get("className")
        if not raw_name:
            continue
        try:
            confidence = float(item.get("confidence") or 0)
        except (TypeError, ValueError):
            confidence = 0.0
        if confidence > 1:
            confidence = confidence / 100.0
        if confidence > best_confidence:
            best_class = normalize_class(raw_name)
            best_confidence = confidence

    if best_class:
        return best_class, best_confidence

    top = payload.get("top") or payload.get("predicted_class")
    if top:
        try:
            confidence = float(payload.get("confidence") or 0)
        except (TypeError, ValueError):
            confidence = 0.0
        if confidence > 1:
            confidence = confidence / 100.0
        return normalize_class(top), confidence
    return None, None


def _sanitize(text):
    return re.sub(r"(api_key=)[^&\s]+", r"\1***", str(text or ""))


def _ssl_context():
    if certifi is not None:
        return ssl.create_default_context(cafile=certifi.where())
    return ssl.create_default_context()


def infer_image(image_bytes, settings):
    # Keep "/" so workspace/project model paths stay valid in the URL.
    model = urllib.parse.quote(settings["model"], safe="/")
    version = urllib.parse.quote(str(settings["version"]), safe="")
    host = "classify.roboflow.com" if settings["task"] == "classify" else "detect.roboflow.com"
    # Hosted classify hides low scores by default (empty top/predictions on webcam).
    query = urllib.parse.urlencode({
        "api_key": settings["api_key"],
        "confidence": 0.01,
    })
    url = "https://{host}/{model}/{version}?{query}".format(
        host=host, model=model, version=version, query=query
    )
    request = urllib.request.Request(
        url,
        data=base64.b64encode(image_bytes),
        method="POST",
    )
    request.add_header("Content-Type", "application/x-www-form-urlencoded")
    try:
        with urllib.request.urlopen(
            request, timeout=TIMEOUT_SECONDS, context=_ssl_context()
        ) as response:
            raw = response.read()
    except urllib.error.HTTPError as err:
        status = getattr(err, "code", 0)
        if status in (401, 403):
            raise RoboflowError("invalid_key")
        if status == 404:
            raise RoboflowError("model_missing")
        raise RoboflowError("server")
    except (TimeoutError, socket.timeout):
        raise RoboflowError("timeout")
    except urllib.error.URLError as err:
        reason = getattr(err, "reason", err)
        if isinstance(reason, (TimeoutError, socket.timeout)):
            raise RoboflowError("timeout")
        raise RoboflowError("unavailable")
    except OSError:
        raise RoboflowError("unavailable")

    try:
        payload = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise RoboflowError("server")

    if isinstance(payload, dict) and payload.get("error"):
        message = str(payload.get("message") or payload.get("error")).lower()
        if "api key" in message or "unauthorized" in message:
            raise RoboflowError("invalid_key")
        if "not found" in message or "does not exist" in message or "model" in message:
            raise RoboflowError("model_missing")
        raise RoboflowError("server")

    return best_prediction(payload)


def log_safe(message):
    print(_sanitize(message), flush=True)
