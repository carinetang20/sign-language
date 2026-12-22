"""Roboflow settings for 2Sign. The API key is read from the environment only."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Class names expected from a BIM Roboflow model. These are vocabulary labels for
# the API response — they are only meaningful after the deployed model is trained
# with matching class names.
BIM_SIGNS = {
    "agong": "Yang di-Pertuan Agong",
    "archery": "Archery",
    "athlete": "Athlete",
    "bad": "Bad",
    "badminton": "Badminton",
    "bathroom": "Bathroom",
    "book": "Book",
    "brunei": "Brunei",
    "car": "Car",
    "court": "Court",
    "datuk": "Datuk",
    "dia": "He / She",
    "ear": "Ear",
    "education": "Education",
    "emergency": "Emergency",
    "eye": "Eye",
    "family": "Family",
    "father": "Father",
    "fire": "Fire",
    "flood": "Flood",
    "food": "Food",
    "good": "Good",
    "goodbye": "Goodbye",
    "government": "Government",
    "gymnastics": "Gymnastics",
    "haji": "Haji",
    "hall": "Hall",
    "hari_raya": "Hari Raya",
    "hello": "Hello",
    "help": "Help",
    "home": "Home",
    "hospital": "Hospital",
    "i": "I",
    "injection": "Injection",
    "johor": "Johor",
    "kami": "We (excluding you)",
    "kedah": "Kedah",
    "kelantan": "Kelantan",
    "king": "King",
    "kita": "We (including you)",
    "klang": "Klang",
    "kuala_lumpur": "Kuala Lumpur",
    "labuan": "Labuan",
    "library": "Library",
    "look": "Look",
    "love": "Love",
    "malaysia": "Malaysia",
    "medina": "Medina",
    "meeting": "Meeting",
    "melaka": "Melaka",
    "merdeka": "Merdeka",
    "miss": "Miss (long for)",
    "morning": "Morning",
    "mother": "Mother",
    "museum": "Museum",
    "name": "Name",
    "need": "Need",
    "negeri_sembilan": "Negeri Sembilan",
    "no": "No",
    "ok": "OK",
    "olympics": "Olympics",
    "onion": "Onion",
    "pahang": "Pahang",
    "passed_away": "Passed away",
    "penang": "Penang",
    "people": "People",
    "perak": "Perak",
    "percent": "Percent",
    "perlis": "Perlis",
    "phone": "Phone",
    "plane": "Plane",
    "plant": "Plant",
    "please": "Please",
    "pull": "Pull",
    "push": "Push",
    "quran": "Al-Quran",
    "repeat": "Repeat",
    "sabah": "Sabah",
    "sarawak": "Sarawak",
    "school": "School",
    "science": "Science",
    "selamat_hari_raya": "Selamat Hari Raya",
    "selangor": "Selangor",
    "sepak_takraw": "Sepak takraw",
    "shah_alam": "Shah Alam",
    "shipwreck": "Shipwreck",
    "sorry": "Sorry",
    "stop": "Stop",
    "terengganu": "Terengganu",
    "thank_you": "Thank you",
    "they": "They",
    "time": "Time",
    "tongue": "Tongue",
    "umrah": "Umrah",
    "understand": "Understand",
    "want": "Want",
    "water": "Water",
    "weightlifting": "Weightlifting",
    "what": "What",
    "where": "Where",
    "year": "Year",
    "yes": "Yes",
    "you": "You",
}


def load_env_file(path=None):
    """Load KEY=VALUE lines from .env without overriding variables already set."""
    env_path = Path(path) if path else ROOT / ".env"
    if not env_path.is_file():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def _flag(name, default=False):
    value = os.environ.get(name)
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _threshold():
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


def load_settings():
    load_env_file()
    task = (os.environ.get("ROBOFLOW_TASK") or "classify").strip().lower()
    if task not in {"detect", "classify"}:
        task = "classify"
    return {
        "api_key": (os.environ.get("ROBOFLOW_API_KEY") or "").strip(),
        "model": (os.environ.get("ROBOFLOW_MODEL") or "").strip(),
        "version": (os.environ.get("ROBOFLOW_VERSION") or "").strip(),
        "task": task,
        "threshold": _threshold(),
        "demo_mode": _flag("DEMO_MODE", False),
    }


def public_status(settings=None):
    """Status safe to send to the browser. Never includes the API key."""
    settings = settings or load_settings()
    configured = bool(settings["api_key"] and settings["model"] and settings["version"])
    bim_lstm = {}
    try:
        from services import bim_lstm_service

        bim_lstm = bim_lstm_service.status()
    except Exception:
        bim_lstm = {"modelLoaded": False}
    bim_match = {"loaded": False}
    try:
        from services import bim_match as bim_match_service

        bim_match = bim_match_service.status()
    except Exception:
        pass
    yolo_v5 = {"loaded": False}
    try:
        from services import yolo_v5 as yolo_v5_service

        yolo_v5 = yolo_v5_service.status()
    except Exception:
        pass
    rf_hand = {"loaded": False}
    try:
        from services import rf_hand_sign as rf_hand_service

        rf_hand = rf_hand_service.status()
    except Exception:
        pass
    cnn_hand = {"loaded": False}
    try:
        from services import cnn_hand_sign as cnn_hand_service

        cnn_hand = cnn_hand_service.status()
    except Exception:
        pass
    asl_alphabet = {"loaded": False}
    try:
        from services.asl_alphabet import load_asl_model

        asl_model = load_asl_model()
        asl_alphabet = {
            "loaded": bool(asl_model.ready()),
            "detail": None if asl_model.ready() else asl_model.error,
            "sequence": getattr(asl_model, "sequence", 30),
        }
    except Exception:
        pass
    hand_fuse = {
        "loaded": bool(rf_hand.get("loaded") or cnn_hand.get("loaded") or asl_alphabet.get("loaded")),
        "socket": "/api/hand-detect",
        "rf": bool(rf_hand.get("loaded")),
        "cnn": bool(cnn_hand.get("loaded")),
        "asl": bool(asl_alphabet.get("loaded")),
        "alphabet": [chr(c) for c in range(ord("A"), ord("Z") + 1)],
    }
    engine = "local"
    if yolo_v5.get("loaded"):
        engine = "yolov5"
    elif settings["demo_mode"]:
        engine = "demo"
    elif configured:
        engine = "roboflow"
    elif hand_fuse.get("loaded"):
        engine = "hand-fuse"
    elif bim_lstm.get("modelLoaded"):
        engine = "bim-lstm"
    elif bim_match.get("loaded"):
        engine = "bim-match"
    return {
        "success": True,
        "demoMode": settings["demo_mode"],
        "configured": configured,
        "model": settings["model"] or None,
        "version": settings["version"] or None,
        "task": settings["task"],
        "confidenceThreshold": settings["threshold"],
        "signSpeak": bool((os.environ.get("SIGN_SPEAK_API_KEY") or "").strip()),
        "engine": engine,
        "bimLstm": bim_lstm,
        "bimMatch": bim_match,
        "yoloV5": yolo_v5,
        "rfHand": rf_hand,
        "cnnHand": cnn_hand,
        "aslAlphabet": asl_alphabet,
        "handFuse": hand_fuse,
        "vocabulary": [{"id": key, "label": label} for key, label in BIM_SIGNS.items()],
        "landmarks": _landmark_status(),
    }


def _landmark_status():
    from services.landmark_live import landmark_status

    return landmark_status()
