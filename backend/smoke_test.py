"""End-to-end API smoke test for AIVI."""

import base64
import json
import sys
import urllib.error
import urllib.request
from io import BytesIO

BASE = "http://127.0.0.1:8000"


def req(method: str, path: str, data: bytes | None = None, content_type: str | None = None):
    headers = {}
    if content_type:
        headers["Content-Type"] = content_type
    r = urllib.request.Request(f"{BASE}{path}", data=data, headers=headers, method=method)
    with urllib.request.urlopen(r, timeout=30) as resp:
        body = resp.read().decode()
        return resp.status, json.loads(body) if body else {}


def make_test_jpeg() -> bytes:
    import numpy as np
    import cv2

    img = np.zeros((120, 160, 3), dtype=np.uint8)
    cv2.rectangle(img, (20, 20), (140, 100), (200, 200, 200), -1)
    ok, buf = cv2.imencode(".jpg", img)
    if not ok:
        raise RuntimeError("Failed to encode test image")
    return buf.tobytes()


def main() -> int:
    passed = 0
    failed = 0

    def check(name: str, fn):
        nonlocal passed, failed
        try:
            fn()
            print(f"  PASS  {name}")
            passed += 1
        except Exception as exc:
            print(f"  FAIL  {name}: {exc}")
            failed += 1

    print("AIVI Smoke Test")
    print("=" * 40)

    def health():
        status, data = req("GET", "/api/health")
        assert status == 200 and data.get("status") == "ok"

    def categories():
        status, data = req("GET", "/api/categories")
        assert status == 200 and len(data) >= 5

    def algorithms():
        status, data = req("GET", "/api/algorithms")
        assert status == 200 and len(data) >= 30

    def suggestions():
        status, data = req("GET", "/api/algorithms/suggestions")
        assert status == 200 and isinstance(data, list)

    def reports():
        status, data = req("GET", "/api/reports/summary")
        assert status == 200 and "total_detections" in data

    session_id = {"id": None}

    def create_session():
        img = make_test_jpeg()
        boundary = "----aiviboundary"
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="category_id"\r\n\r\n1\r\n'
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="input_mode"\r\n\r\nimage\r\n'
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="selected_algorithms"\r\n\r\nrule_pipeline\r\n'
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="reference_image"; filename="ref.jpg"\r\n'
            f"Content-Type: image/jpeg\r\n\r\n"
        ).encode() + img + f"\r\n--{boundary}--\r\n".encode()
        status, data = req(
            "POST",
            "/api/sessions",
            data=body,
            content_type=f"multipart/form-data; boundary={boundary}",
        )
        assert status == 200 and data.get("id")
        session_id["id"] = data["id"]

    def inspect():
        sid = session_id["id"]
        assert sid
        img = make_test_jpeg()
        # Slightly different sample to trigger comparison
        import numpy as np
        import cv2

        arr = cv2.imdecode(np.frombuffer(img, np.uint8), cv2.IMREAD_COLOR)
        cv2.circle(arr, (80, 60), 15, (0, 0, 255), -1)
        _, buf = cv2.imencode(".jpg", arr)
        sample = buf.tobytes()
        boundary = "----aiviboundary2"
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="image"; filename="sample.jpg"\r\n'
            f"Content-Type: image/jpeg\r\n\r\n"
        ).encode() + sample + f"\r\n--{boundary}--\r\n".encode()
        status, data = req(
            "POST",
            f"/api/sessions/{sid}/inspect",
            data=body,
            content_type=f"multipart/form-data; boundary={boundary}",
        )
        assert status == 200 and data.get("detections")

    def tickets():
        status, data = req("GET", "/api/tickets")
        assert status == 200 and isinstance(data, list)

    def metrics():
        sid = session_id["id"]
        status, data = req("GET", f"/api/sessions/{sid}/metrics")
        assert status == 200 and "total" in data

    for name, fn in [
        ("Health", health),
        ("Categories", categories),
        ("Algorithms (36+)", algorithms),
        ("Suggestions", suggestions),
        ("Reports summary", reports),
        ("Create session", create_session),
        ("Run inspection", inspect),
        ("Tickets list", tickets),
        ("Session metrics", metrics),
    ]:
        check(name, fn)

    print("=" * 40)
    print(f"Results: {passed} passed, {failed} failed")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
