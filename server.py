#!/usr/bin/env python3
"""Serve the 2Sign site and a local SQLite database on one port."""

import base64
import hashlib
import json
import os
import sqlite3
import sys
import time
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from config.roboflow import load_env_file
from routes.recognition import parse_upload, recognize, status as recognition_status
from services.landmark_live import serve as serve_landmarks
from services.bim_detect_live import serve as serve_bim_detect
from services.bim_match_live import serve as serve_bim_match
from services.yolo_live import serve as serve_yolo_detect
from services.rf_hand_live import serve as serve_rf_hand
from services.cnn_hand_live import serve as serve_cnn_hand
from services.hand_fuse_live import serve as serve_hand_fuse
from services import bim_lstm_service
from services import cnn_hand_sign as cnn_hand_service
from services.signspeak_live import GUID, configured as signspeak_configured, relay as relay_signspeak

WEB = ROOT / "web"
MAX_IMAGE_BYTES = 8_000_000
DB_PATH = ROOT / "data" / "2sign.db"
# Loopback by default. A real phone can only reach the server if this is set to
# 0.0.0.0, which exposes every endpoint (including Roboflow-backed recognition)
# to the local network, so only do that on a network you trust.
HOST = os.environ.get("TWOSIGN_HOST", "127.0.0.1")
PORT = int(os.environ.get("TWOSIGN_PORT", "8080"))


def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS translations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            signs TEXT NOT NULL,
            translation TEXT NOT NULL,
            language TEXT NOT NULL,
            confidence REAL,
            created_at INTEGER NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS profiles (
            user_id TEXT PRIMARY KEY,
            templates TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )
    conn.commit()
    return conn


@contextmanager
def db():
    conn = connect()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def clean_user(value):
    text = str(value or "local").strip()
    if not text or len(text) > 64:
        return "local"
    allowed = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_")
    if any(ch not in allowed for ch in text):
        return "local"
    return text


def row_to_item(row):
    return {
        "id": row["id"],
        "signs": json.loads(row["signs"]),
        "translation": row["translation"],
        "language": row["language"],
        "confidence": row["confidence"],
        "createdAt": row["created_at"],
    }


class SignBridgeHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self.send_json(200, {"ok": True, "engine": "sqlite", "file": "data/2sign.db"})
            return
        if parsed.path == "/api/history":
            self.list_history(parsed)
            return
        if parsed.path == "/api/profile":
            self.get_profile(parsed)
            return
        if parsed.path == "/api/recognition/status":
            code, payload = recognition_status()
            self.send_json(code, payload)
            return
        if parsed.path == "/api/evaluation":
            self.send_evaluation()
            return
        if parsed.path == "/api/live-translate":
            self.live_translate()
            return
        if parsed.path == "/api/live-landmarks":
            self.live_landmarks()
            return
        if parsed.path == "/api/bim-detect":
            self.bim_detect()
            return
        if parsed.path == "/api/bim-match":
            self.bim_match()
            return
        if parsed.path == "/api/yolo-detect":
            self.yolo_detect()
            return
        if parsed.path == "/api/rf-detect":
            self.rf_detect()
            return
        if parsed.path == "/api/cnn-detect":
            self.cnn_detect()
            return
        if parsed.path == "/api/hand-detect":
            self.hand_detect()
            return
        if parsed.path == "/api/bim-lstm/status":
            self.send_json(200, bim_lstm_service.status())
            return
        super().do_GET()

    def begin_websocket(self):
        """Switch this request to a WebSocket. An error JSON response means it did not."""
        if self.headers.get("Upgrade", "").lower() != "websocket":
            self.send_json(426, {"error": "A live socket is required."})
            return False
        client_key = self.headers.get("Sec-WebSocket-Key", "").strip()
        if not client_key:
            self.send_json(400, {"error": "Missing socket key."})
            return False
        accept = base64.b64encode(hashlib.sha1((client_key + GUID).encode("ascii")).digest()).decode("ascii")
        self.send_response(101, "Switching Protocols")
        self.send_header("Upgrade", "websocket")
        self.send_header("Connection", "Upgrade")
        self.send_header("Sec-WebSocket-Accept", accept)
        self.end_headers()
        return True

    def live_translate(self):
        """Upgrade to a WebSocket and relay video slices to Sign-Speak."""
        if self.headers.get("Upgrade", "").lower() != "websocket":
            self.send_json(426, {"error": "A live socket is required."})
            return
        load_env_file()
        if not signspeak_configured():
            self.send_json(503, {"error": "Add SIGN_SPEAK_API_KEY to the server .env."})
            return
        if not self.begin_websocket():
            return
        try:
            relay_signspeak(self.rfile, self.request.sendall)
        except Exception as exc:
            print("live-translate closed: " + type(exc).__name__)

    def live_landmarks(self):
        """Upgrade to a WebSocket and read MediaPipe landmark frames."""
        if not self.begin_websocket():
            return
        try:
            serve_landmarks(self.rfile, self.request.sendall)
        except Exception as exc:
            print("live-landmarks closed: " + type(exc).__name__)

    def bim_detect(self):
        """Upgrade to a WebSocket for bimsigner-style Holistic + LSTM detection."""
        if not self.begin_websocket():
            return
        try:
            serve_bim_detect(self.rfile, self.request.sendall, language="en")
        except Exception as exc:
            print("bim-detect closed: " + type(exc).__name__)

    def bim_match(self):
        """Upgrade to a WebSocket for landmark template matching of filmed BIM signs."""
        if not self.begin_websocket():
            return
        try:
            serve_bim_match(self.rfile, self.request.sendall)
        except Exception as exc:
            print("bim-match closed: " + type(exc).__name__)

    def yolo_detect(self):
        """Upgrade to a WebSocket for live YOLOv5 bounding-box translation."""
        if not self.begin_websocket():
            return
        try:
            serve_yolo_detect(self.rfile, self.request.sendall)
        except Exception as exc:
            print("yolo-detect closed: " + type(exc).__name__)

    def rf_detect(self):
        """Upgrade to a WebSocket for Random-Forest letter detection (tutorial)."""
        if not self.begin_websocket():
            return
        try:
            serve_rf_hand(self.rfile, self.request.sendall)
        except Exception as exc:
            print("rf-detect closed: " + type(exc).__name__)

    def cnn_detect(self):
        """Upgrade to a WebSocket for CNN letter detection (MediaPipe crop + Keras)."""
        if not self.begin_websocket():
            return
        try:
            serve_cnn_hand(self.rfile, self.request.sendall)
        except Exception as exc:
            print("cnn-detect closed: " + type(exc).__name__)

    def hand_detect(self):
        """Upgrade to a WebSocket for fused RF + CNN letter detection."""
        if not self.begin_websocket():
            return
        try:
            serve_hand_fuse(self.rfile, self.request.sendall)
        except Exception as exc:
            print("hand-detect closed: " + type(exc).__name__)

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/history":
            self.create_history()
            return
        if parsed.path == "/api/recognize":
            self.recognize_sign()
            return
        if parsed.path == "/api/cnn-predict":
            self.cnn_predict()
            return
        self.send_json(404, {"error": "Not found"})

    def cnn_predict(self):
        """Image upload → MediaPipe crop → CNN letter (video upload path)."""
        import cv2
        import numpy as np

        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_IMAGE_BYTES:
            self.send_json(400, {"success": False, "error": "Image required."})
            return
        body = self.rfile.read(length)
        content_type = self.headers.get("Content-Type", "")
        image_bytes, _language = parse_upload(body, content_type)
        if not image_bytes:
            image_bytes = body
        try:
            frame = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
        except Exception:
            frame = None
        if frame is None:
            self.send_json(400, {"success": False, "error": "Could not decode image."})
            return
        hit = cnn_hand_service.predict_frame(frame)
        self.send_json(
            200,
            {
                "success": not bool(hit.get("no_hands")),
                "prediction": hit.get("sign"),
                "label": hit.get("label"),
                "confidence": hit.get("confidence"),
                "box": hit.get("box"),
                "message": hit.get("message") or hit.get("label"),
            },
        )

    def do_PUT(self):
        if urlparse(self.path).path == "/api/profile":
            self.save_profile()
            return
        self.send_json(404, {"error": "Not found"})

    def do_PATCH(self):
        history_id = self.history_id()
        if history_id is None:
            self.send_json(404, {"error": "Not found"})
            return
        self.update_history(history_id)

    def do_DELETE(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/history":
            user = clean_user(parse_qs(parsed.query).get("user", ["local"])[0])
            with db() as conn:
                conn.execute("DELETE FROM translations WHERE user_id = ?", (user,))
            self.send_json(200, {"ok": True})
            return
        history_id = self.history_id()
        if history_id is None:
            self.send_json(404, {"error": "Not found"})
            return
        with db() as conn:
            conn.execute("DELETE FROM translations WHERE id = ?", (history_id,))
        self.send_json(200, {"ok": True})

    def history_id(self):
        path = urlparse(self.path).path
        prefix = "/api/history/"
        if not path.startswith(prefix):
            return None
        try:
            return int(path[len(prefix):])
        except ValueError:
            return None

    def list_history(self, parsed):
        user = clean_user(parse_qs(parsed.query).get("user", ["local"])[0])
        with db() as conn:
            rows = conn.execute(
                """
                SELECT id, signs, translation, language, confidence, created_at
                FROM translations
                WHERE user_id = ?
                ORDER BY created_at DESC, id DESC
                """,
                (user,),
            ).fetchall()
        self.send_json(200, {"items": [row_to_item(row) for row in rows]})

    def create_history(self):
        body = self.read_json()
        if body is None:
            return
        item = self.normalize_translation(body)
        if item is None:
            self.send_json(400, {"error": "A translation is required"})
            return
        with db() as conn:
            cur = conn.execute(
                """
                INSERT INTO translations (user_id, signs, translation, language, confidence, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                item,
            )
            row = conn.execute(
                """
                SELECT id, signs, translation, language, confidence, created_at
                FROM translations WHERE id = ?
                """,
                (cur.lastrowid,),
            ).fetchone()
        self.send_json(201, row_to_item(row))

    def update_history(self, history_id):
        body = self.read_json()
        if body is None:
            return
        item = self.normalize_translation(body)
        if item is None:
            self.send_json(400, {"error": "A translation is required"})
            return
        with db() as conn:
            cur = conn.execute(
                """
                UPDATE translations
                SET signs = ?, translation = ?, language = ?, confidence = ?, created_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (item[1], item[2], item[3], item[4], item[5], history_id, item[0]),
            )
            if cur.rowcount == 0:
                self.send_json(404, {"error": "Not found"})
                return
            row = conn.execute(
                """
                SELECT id, signs, translation, language, confidence, created_at
                FROM translations WHERE id = ?
                """,
                (history_id,),
            ).fetchone()
        self.send_json(200, row_to_item(row))

    def get_profile(self, parsed):
        user = clean_user(parse_qs(parsed.query).get("user", ["local"])[0])
        with db() as conn:
            row = conn.execute(
                "SELECT templates, updated_at FROM profiles WHERE user_id = ?",
                (user,),
            ).fetchone()
        if row is None:
            self.send_json(200, {"templates": {}, "updatedAt": None})
            return
        self.send_json(200, {"templates": json.loads(row["templates"]), "updatedAt": row["updated_at"]})

    def save_profile(self):
        body = self.read_json()
        if body is None:
            return
        templates = body.get("templates")
        if not isinstance(templates, dict):
            self.send_json(400, {"error": "templates must be an object"})
            return
        user = clean_user(body.get("userId"))
        updated = str(body.get("updatedAt") or "")
        with db() as conn:
            conn.execute(
                """
                INSERT INTO profiles (user_id, templates, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    templates = excluded.templates,
                    updated_at = excluded.updated_at
                """,
                (user, json.dumps(templates), updated),
            )
        self.send_json(200, {"ok": True})

    def normalize_translation(self, body):
        translation = str(body.get("translation") or "").strip()
        if not translation:
            return None
        signs = body.get("signs")
        if not isinstance(signs, list):
            signs = []
        signs = [str(sign)[:40] for sign in signs[:40]]
        language = str(body.get("language") or "en")[:12]
        confidence = body.get("confidence")
        if not isinstance(confidence, (int, float)):
            confidence = None
        created = body.get("createdAt")
        if not isinstance(created, int):
            created = int(time.time() * 1000)
        return (
            clean_user(body.get("userId")),
            json.dumps(signs),
            translation[:500],
            language,
            confidence,
            created,
        )

    def recognize_sign(self):
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0 or length > MAX_IMAGE_BYTES:
            self.send_json(400, {
                "success": False,
                "prediction": None,
                "message": "The captured image could not be read. Try again.",
                "code": "invalid_image",
            })
            return
        body = self.rfile.read(length)
        image, language = parse_upload(body, self.headers.get("Content-Type", ""))
        code, payload = recognize(image, language)
        self.send_json(code, payload)

    def read_json(self):
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0 or length > 100_000:
            self.send_json(400, {"error": "Invalid body"})
            return None
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_json(400, {"error": "Invalid JSON"})
            return None

    def end_headers(self):
        path = urlparse(self.path).path
        if not path.startswith("/api/"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_evaluation(self):
        path = ROOT / "dataset" / "results.json"
        if not path.is_file():
            self.send_json(
                200,
                {
                    "pending": True,
                    "message": "Run: python3 scripts/run_roboflow_eval.py",
                    "accuracy": None,
                    "precision": None,
                    "recall": None,
                    "f1": None,
                    "samples": 0,
                },
            )
            return
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            self.send_json(500, {"pending": True, "message": "Could not read results.json"})
            return
        self.send_json(200, payload)

    def send_json(self, status, payload):
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)


def main():
    connect().close()
    server = ThreadingHTTPServer((HOST, PORT), SignBridgeHandler)
    print(f"2Sign http://{HOST}:{PORT}  database {DB_PATH.relative_to(ROOT)}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
