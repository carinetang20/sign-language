"""Landmark session: shape checks, a stable feature vector, and the live socket."""

import json
import os
import socket
import threading
import unittest
from http.server import ThreadingHTTPServer

from server import SignBridgeHandler
from services.landmark_live import (
    POINTS,
    Session,
    SignModel,
    frame_vector,
    parse_message,
    serve,
)
from services.signspeak_live import read_frame, write_frame


def hand(origin_x=0.2, origin_y=0.4):
    points = []
    for index in range(POINTS):
        points.append({
            "x": origin_x + (index % 5) * 0.01,
            "y": origin_y + (index // 5) * 0.01,
            "z": 0.01,
        })
    points[0] = {"x": origin_x, "y": origin_y, "z": 0.0}
    points[9] = {"x": origin_x, "y": origin_y - 0.2, "z": 0.0}
    return points


class RecordingModel:
    name = "recording"

    def __init__(self):
        self.seen = None

    def ready(self):
        return True

    def predict(self, window):
        self.seen = window
        return {"sign": "hello", "confidence": 0.91, "label": "Hello"}


class LandmarkTests(unittest.TestCase):
    def test_orders_hands_left_to_right(self):
        payload = json.dumps({
            "hands": [hand(0.7), hand(0.2)],
        }).encode("utf-8")
        kind, hands, _labels = parse_message(payload)
        self.assertEqual(kind, "frame")
        self.assertLess(hands[0][0][0], hands[1][0][0])

    def test_rejects_a_short_hand(self):
        payload = json.dumps({"hands": [hand()[:10]]}).encode("utf-8")
        with self.assertRaises(ValueError):
            parse_message(payload)

    def test_shift_does_not_change_the_feature_vector(self):
        _, left, _labels = parse_message(json.dumps({"hands": [hand(0.2, 0.4)]}).encode("utf-8"))
        _, right, _labels = parse_message(json.dumps({"hands": [hand(0.55, 0.7)]}).encode("utf-8"))
        first = frame_vector(left)
        second = frame_vector(right)
        self.assertEqual(len(first), 2 + POINTS * 3 * 2)
        for left, right in zip(first, second):
            self.assertAlmostEqual(left, right, places=6)

    def test_full_window_waits_for_a_model(self):
        session = Session(model=SignModel(), length=8)
        message = None
        for _ in range(8):
            message = session.push(json.dumps({"hands": [hand()]}).encode("utf-8"))
        self.assertEqual(message["type"], "waiting_model")
        self.assertEqual(message["frames"], 8)
        again = session.push(json.dumps({"hands": [hand()]}).encode("utf-8"))
        self.assertIsNone(again)

    def test_model_prediction_is_sent_once_per_sign(self):
        model = RecordingModel()
        session = Session(model=model, length=8)
        os.environ["CONFIDENCE_THRESHOLD"] = "0.60"
        message = None
        for _ in range(8):
            message = session.push(json.dumps({"hands": [hand()]}).encode("utf-8"))
        self.assertEqual(message["sign"], "hello")
        self.assertEqual(message["confidence"], 0.91)
        self.assertEqual(len(model.seen), 8)
        repeat = session.push(json.dumps({"hands": [hand()]}).encode("utf-8"))
        self.assertIsNone(repeat)

    def test_right_hand_letter_is_sent_once_until_reset(self):
        class OneLetter:
            name = "asl-alphabet"
            raw_landmarks = True
            sequence = 2

            def ready(self):
                return True

            def predict(self, window):
                self.seen = window
                return {"sign": "A", "confidence": 0.8, "label": "A"}

        model = OneLetter()
        session = Session(model=model, length=2)
        frame = json.dumps({"hands": [hand(0.2), hand(0.7)], "labels": ["Right", "Left"]}).encode("utf-8")
        self.assertIsNone(session.push(frame))
        message = session.push(frame)
        self.assertEqual(message["sign"], "A")
        self.assertEqual(len(model.seen[0]), 63)
        self.assertAlmostEqual(model.seen[0][0], 0.2, places=5)
        self.assertIsNone(session.push(frame))
        session.push(json.dumps({"type": "reset"}).encode("utf-8"))
        session.push(frame)
        again = session.push(frame)
        self.assertEqual(again["sign"], "A")

    def test_socket_round_trip(self):
        client, server = socket.socketpair()
        worker = threading.Thread(
            target=serve,
            args=(server.makefile("rb"), server.sendall),
            daemon=True,
        )
        worker.start()
        reader = client.makefile("rb")
        opcode, payload = read_frame(reader)
        self.assertEqual(opcode, 1)
        ready = json.loads(payload.decode("utf-8"))
        self.assertEqual(ready["type"], "ready")
        self.assertIn("modelLoaded", ready)
        write_frame(
            client.sendall,
            1,
            json.dumps({"hands": [[{"x": 1}]]}),
            mask=True,
        )
        opcode, payload = read_frame(reader)
        error = json.loads(payload.decode("utf-8"))
        self.assertEqual(error["type"], "error")
        write_frame(client.sendall, 8, b"", mask=True)
        worker.join(timeout=2)
        client.close()
        server.close()

    def test_http_upgrade_and_status(self):
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), SignBridgeHandler)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        port = httpd.server_address[1]
        try:
            status = socket.create_connection(("127.0.0.1", port))
            status.sendall(
                b"GET /api/recognition/status HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n"
            )
            raw = status.recv(8192).decode("utf-8")
            status.close()
            body = raw.split("\r\n\r\n", 1)[1]
            payload = json.loads(body)
            self.assertEqual(payload["landmarks"]["socket"], "/api/live-landmarks")
            self.assertIn("modelLoaded", payload["landmarks"])

            key = "dGhlIHNhbXBsZSBub25jZQ=="
            sock = socket.create_connection(("127.0.0.1", port))
            sock.sendall((
                "GET /api/live-landmarks HTTP/1.1\r\n"
                f"Host: 127.0.0.1:{port}\r\n"
                "Upgrade: websocket\r\n"
                "Connection: Upgrade\r\n"
                f"Sec-WebSocket-Key: {key}\r\n"
                "Sec-WebSocket-Version: 13\r\n"
                "\r\n"
            ).encode("ascii"))
            reader = sock.makefile("rb")
            self.assertIn(b"101", reader.readline())
            while True:
                line = reader.readline()
                if line in (b"\r\n", b"\n", b""):
                    break
            opcode, frame = read_frame(reader)
            self.assertEqual(opcode, 1)
            ready = json.loads(frame.decode("utf-8"))
            self.assertEqual(ready["type"], "ready")
            self.assertEqual(ready["points"], POINTS)
            write_frame(sock.sendall, 8, b"", mask=True)
            sock.close()
        finally:
            httpd.shutdown()
            httpd.server_close()


if __name__ == "__main__":
    unittest.main()
