"""Proxy Sign-Speak's live sign-to-text socket so the API key stays on the server."""

import base64
import hashlib
import json
import math
import os
import socket
import ssl
import struct
import threading

GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
HOST = "api.sign-speak.com"
PATH = "/stream-recognize-sign"
MIN_CONFIDENCE = math.log(0.5)
MAX_FRAME = 2_000_000


def configured():
    return bool((os.environ.get("SIGN_SPEAK_API_KEY") or "").strip())


def _read_exact(stream, size):
    buf = bytearray()
    while len(buf) < size:
        chunk = stream.read(size - len(buf))
        if not chunk:
            raise EOFError("socket closed")
        buf.extend(chunk)
    return bytes(buf)


def read_frame(stream):
    header = _read_exact(stream, 2)
    first, second = header[0], header[1]
    opcode = first & 0x0F
    masked = (second & 0x80) != 0
    length = second & 0x7F
    if length == 126:
        length = struct.unpack("!H", _read_exact(stream, 2))[0]
    elif length == 127:
        length = struct.unpack("!Q", _read_exact(stream, 8))[0]
    if length > MAX_FRAME:
        raise ValueError("frame too large")
    mask = _read_exact(stream, 4) if masked else b""
    payload = _read_exact(stream, length) if length else b""
    if masked:
        payload = bytes(payload[i] ^ mask[i % 4] for i in range(length))
    return opcode, payload


def write_frame(send, opcode, payload, mask=False):
    if isinstance(payload, str):
        payload = payload.encode("utf-8")
    length = len(payload)
    header = bytes([0x80 | opcode])
    flag = 0x80 if mask else 0
    if length < 126:
        header += bytes([flag | length])
    elif length < 65536:
        header += bytes([flag | 126]) + struct.pack("!H", length)
    else:
        header += bytes([flag | 127]) + struct.pack("!Q", length)
    if mask:
        key = os.urandom(4)
        header += key
        payload = bytes(payload[i] ^ key[i % 4] for i in range(length))
    send(header + payload)


def transcript(payload):
    """Join Sign-Speak words the same way their SDK keeps a live caption."""
    try:
        data = json.loads(payload.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    if data == "OUT_OF_QUOTA":
        return {"error": "Sign-Speak quota is used up."}
    rows = data.get("prediction") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        return None
    words = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        word = str(row.get("prediction") or "").strip()
        confidence = row.get("confidence")
        if not word:
            continue
        if isinstance(confidence, (int, float)) and confidence <= MIN_CONFIDENCE:
            continue
        words.append(word)
    text = " ".join(words).strip()
    if not text:
        return {"unclear": True}
    return {"text": text}


def _open_sign_speak():
    key = (os.environ.get("SIGN_SPEAK_API_KEY") or "").strip()
    model = (os.environ.get("SIGN_SPEAK_MODEL") or "SLR.2.sm").strip() or "SLR.2.sm"
    raw = socket.create_connection((HOST, 443), timeout=20)
    ctx = ssl.create_default_context()
    remote = ctx.wrap_socket(raw, server_hostname=HOST)
    ws_key = base64.b64encode(os.urandom(16)).decode()
    request = (
        f"GET {PATH} HTTP/1.1\r\n"
        f"Host: {HOST}\r\n"
        "Upgrade: websocket\r\n"
        "Connection: Upgrade\r\n"
        f"Sec-WebSocket-Key: {ws_key}\r\n"
        "Sec-WebSocket-Version: 13\r\n"
        "\r\n"
    )
    remote.sendall(request.encode("ascii"))
    reader = remote.makefile("rb")
    status_line = reader.readline().decode("iso-8859-1", "replace")
    while True:
        line = reader.readline()
        if line in (b"\r\n", b"\n", b""):
            break
    if "101" not in status_line:
        remote.close()
        raise ConnectionError("Sign-Speak did not open a live session.")
    config = {
        "api_key": key,
        "model": model,
        "single_recognition_mode": False,
        "slice_length": 700,
    }
    write_frame(remote.sendall, 1, json.dumps(config), mask=True)
    return remote, reader


def relay(browser_reader, browser_send):
    """Forward camera slices to Sign-Speak and captions back to the browser."""
    try:
        remote, remote_reader = _open_sign_speak()
    except (OSError, ConnectionError, ssl.SSLError):
        write_frame(
            browser_send,
            1,
            json.dumps({"error": "Sign-Speak did not open a live session."}),
            mask=False,
        )
        return
    closed = threading.Event()

    def upstream():
        try:
            while not closed.is_set():
                opcode, payload = read_frame(browser_reader)
                if opcode == 8:
                    break
                if opcode == 9:
                    write_frame(browser_send, 10, payload, mask=False)
                    continue
                if opcode == 10 or opcode == 0:
                    continue
                if opcode == 1:
                    write_frame(remote.sendall, 1, payload, mask=True)
                elif opcode == 2:
                    write_frame(remote.sendall, 2, payload, mask=True)
        except (EOFError, OSError, ValueError):
            pass
        finally:
            closed.set()
            try:
                write_frame(remote.sendall, 1, "DONE", mask=True)
            except OSError:
                pass
            try:
                remote.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass

    def downstream():
        try:
            while not closed.is_set():
                opcode, payload = read_frame(remote_reader)
                if opcode == 8:
                    break
                if opcode == 9:
                    write_frame(remote.sendall, 10, payload, mask=True)
                    continue
                if opcode != 1 or not payload:
                    continue
                message = transcript(payload)
                if message:
                    write_frame(browser_send, 1, json.dumps(message), mask=False)
        except (EOFError, OSError, ValueError):
            pass
        finally:
            closed.set()
            try:
                write_frame(browser_send, 8, b"", mask=False)
            except OSError:
                pass

    incoming = threading.Thread(target=upstream, daemon=True)
    incoming.start()
    downstream()
    incoming.join(timeout=2)
    remote.close()
