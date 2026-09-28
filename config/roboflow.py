"""Roboflow settings for SignBridge. The API key is read from the environment only."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Placeholder BIM classes. These names are a vocabulary map, not proof that a
# Roboflow model has been trained to recognise them.
BIM_SIGNS = {
    "hello": "Hello",
    "thank_you": "Thank You",
    "yes": "Yes",
    "no": "No",
    "help": "Help",
    "sorry": "Sorry",
    "please": "Please",
    "water": "Water",
    "food": "Food",
    "hospital": "Hospital",
    "school": "School",
    "home": "Home",
    "emergency": "Emergency",
    "good": "Good",
    "need": "Need",
    "stop": "Stop",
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
    task = (os.environ.get("ROBOFLOW_TASK") or "detect").strip().lower()
    if task not in {"detect", "classify"}:
        task = "detect"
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
    return {
        "success": True,
        "demoMode": settings["demo_mode"],
        "configured": configured,
        "model": settings["model"] or None,
        "version": settings["version"] or None,
        "task": settings["task"],
        "confidenceThreshold": settings["threshold"],
        "signSpeak": bool((os.environ.get("SIGN_SPEAK_API_KEY") or "").strip()),
        "vocabulary": [{"id": key, "label": label} for key, label in BIM_SIGNS.items()],
    }
