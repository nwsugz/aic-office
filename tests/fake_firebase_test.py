#!/usr/bin/env python3
"""Firebase Realtime Database REST 흉내 서버 + 두 클라이언트 실시간 동기화 검증.

앱의 Firebase 모드(GET · PUT · EventSource 스트림)를 실제 코드 그대로 통과시킨다.
Firebase 프로젝트 없이도 실시간 경로가 동작하는지 확인하는 용도.
"""
import http.server
import json
import os
import queue
import threading
import time
import urllib.parse

from playwright.sync_api import sync_playwright

STATIC_PORT = 8793
FAKE_PORT = 8794
ROOT = "aic-secretariat"

STATE = {}
SUBSCRIBERS = []
LOCK = threading.Lock()
SHOTS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

fails = []


def check(name, cond, extra=""):
    print(("PASS " if cond else "FAIL ") + name + ((" | " + str(extra)) if extra else ""))
    if not cond:
        fails.append(name)


def broadcast(event):
    with LOCK:
        subs = list(SUBSCRIBERS)
    for q in subs:
        q.put(event)


class FakeFirebase(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,PUT,POST,DELETE,OPTIONS")

    def _json(self, obj, status=200):
        body = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self._cors()
        self.end_headers()

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path.endswith(".json"):
            path = path[:-5]
        accept = self.headers.get("Accept", "")
        if path == "/%s/messages" % ROOT and "text/event-stream" in accept:
            self.protocol_version = "HTTP/1.0"
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "close")
            self._cors()
            self.end_headers()
            q = queue.Queue()
            with LOCK:
                SUBSCRIBERS.append(q)
            try:
                with LOCK:
                    initial = {"path": "/", "data": dict(STATE)}
                self.wfile.write(b"event: put\ndata: " + json.dumps(initial).encode() + b"\n\n")
                self.wfile.flush()
                while True:
                    try:
                        ev = q.get(timeout=10)
                    except queue.Empty:
                        self.wfile.write(b"event: keep-alive\ndata: null\n\n")
                        self.wfile.flush()
                        continue
                    self.wfile.write(b"event: put\ndata: " + json.dumps(ev).encode() + b"\n\n")
                    self.wfile.flush()
            except Exception:
                pass
            finally:
                with LOCK:
                    if q in SUBSCRIBERS:
                        SUBSCRIBERS.remove(q)
            return
        if path == "/%s/messages" % ROOT:
            with LOCK:
                self._json(dict(STATE) if STATE else None)
            return
        if path == "/%s" % ROOT:
            self._json({"messages": True} if STATE else None)
            return
        if path.startswith("/%s/messages/" % ROOT):
            mid = path.rsplit("/", 1)[-1]
            with LOCK:
                self._json(STATE.get(mid))
            return
        self._json({"error": "not found"}, 404)

    def do_PUT(self):
        path = urllib.parse.urlparse(self.path).path
        if path.endswith(".json"):
            path = path[:-5]
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b"{}"
        if not path.startswith("/%s/messages/" % ROOT):
            self._json({"error": "not found"}, 404)
            return
        mid = path.rsplit("/", 1)[-1]
        data = json.loads(raw)
        data["id"] = data.get("id") or mid
        with LOCK:
            STATE[mid] = data
        self._json(data)
        broadcast({"path": "/" + mid, "data": data})


class Static(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=SHOTS, **kw)

    def log_message(self, *a):
        pass


def start(port, handler):
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    s1 = start(STATIC_PORT, Static)
    s2 = start(FAKE_PORT, FakeFirebase)
    cfg = json.dumps({"databaseURL": "http://127.0.0.1:%d" % FAKE_PORT, "root": ROOT})
    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            def new_page():
                ctx = browser.new_context(viewport={"width": 1280, "height": 900})
                ctx.add_init_script("localStorage.setItem('aic.chat.config.v1', %s)" % json.dumps(cfg))
                pg = ctx.new_page()
                pg.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
                pg.on("pageerror", lambda e: errors.append("pageerror: %s" % e))
                pg.goto("http://127.0.0.1:%d/index.html?tab=chat" % STATIC_PORT, wait_until="load")
                pg.wait_for_selector("#panel-chat:not([hidden])", timeout=8000)
                return ctx, pg

            ctx_a, a = new_page()
            a.wait_for_selector("#chatStatusText:text('실시간 연결됨')", timeout=10000)
            check("파이어베이스: 상태 배지 '실시간 연결됨'", "실시간 연결됨" in a.locator("#chatStatusText").inner_text())

            a.fill("#chatInput", "@피뇨 Firebase 실시간 테스트 1")
            a.click("#chatSend")
            a.wait_for_timeout(600)
            check("파이어베이스: 전송 후 서버 저장", len(STATE) == 1, list(STATE.keys()))
            check("파이어베이스: 말풍선 표시", "Firebase 실시간 테스트 1" in a.locator("#chatLog").inner_text())

            ctx_b, b = new_page()
            b.wait_for_selector("#chatLog .msg", timeout=10000)
            b.wait_for_timeout(400)
            check("파이어베이스: 두 번째 기기가 기존 메시지 수신", "Firebase 실시간 테스트 1" in b.locator("#chatLog").inner_text())
            check("파이어베이스: 두 번째 기기도 실시간 배지", "실시간 연결됨" in b.locator("#chatStatusText").inner_text())

            a.fill("#chatInput", "도현 님께 보내는 두 번째 메시지")
            a.click("#chatSend")
            got = False
            for _ in range(20):
                b.wait_for_timeout(300)
                if "도현 님께 보내는 두 번째 메시지" in b.locator("#chatLog").inner_text():
                    got = True
                    break
            check("파이어베이스: 새로고침 없이 실시간 수신(스트림)", got)

            b.click('.chat-who__btn[data-sender="도현"]')
            b.fill("#chatInput", "@현주 반대 방향 확인 메시지")
            b.click("#chatSend")
            got2 = False
            for _ in range(20):
                a.wait_for_timeout(300)
                if "반대 방향 확인 메시지" in a.locator("#chatLog").inner_text():
                    got2 = True
                    break
            check("파이어베이스: 반대 방향(도현 → 현주) 수신", got2)
            check("파이어베이스: 서버에 3건 저장", len(STATE) == 3, len(STATE))

            a.evaluate("window.scrollTo(0,0)")
            a.wait_for_timeout(200)
            a.screenshot(path=os.path.join(SHOTS, "preview-chat-live-mode.png"))

            # UI로 URL 입력 → 저장하고 연결 (실제 사용자 흐름)
            ctx_c = browser.new_context(viewport={"width": 1280, "height": 900})
            c = ctx_c.new_page()
            c.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
            c.on("pageerror", lambda e: errors.append("pageerror: %s" % e))
            c.goto("http://127.0.0.1:%d/index.html?tab=chat" % STATIC_PORT, wait_until="load")
            c.wait_for_selector("#panel-chat:not([hidden])", timeout=8000)
            check("설정 UI: 처음엔 로컬 모드", "로컬 미리보기 모드" in c.locator("#chatStatusText").inner_text())
            c.click("#chatSettingsBtn")
            c.fill("#chatDbUrl", "http://127.0.0.1:%d" % FAKE_PORT)
            c.click("#chatTestConfig")
            c.wait_for_timeout(600)
            check("설정 UI: 연결 테스트 성공", "연결 성공" in c.locator("#chatTestResult").inner_text(),
                  c.locator("#chatTestResult").inner_text())
            c.click("#chatSaveConfig")
            c.wait_for_selector("#chatStatusText:text('실시간 연결됨')", timeout=10000)
            check("설정 UI: 저장 후 실시간 연결", "실시간 연결됨" in c.locator("#chatStatusText").inner_text())
            c.wait_for_selector("#chatLog .msg", timeout=8000)
            check("설정 UI: 서버 메시지 3건 불러옴", c.locator("#chatLog .msg").count() == 3, c.locator("#chatLog .msg").count())
            ctx_c.close()

            # 로컬 모드로 되돌리기
            a.click("#chatSettingsBtn")
            a.click("#chatLocalMode")
            a.wait_for_timeout(500)
            check("설정: 로컬 모드 복귀", "로컬 미리보기 모드" in a.locator("#chatStatusText").inner_text())
            ctx_a.close()
            ctx_b.close()
            browser.close()
    finally:
        s1.shutdown()
        s2.shutdown()

    print("\n콘솔/페이지 에러 %d건" % len(errors))
    for e in errors:
        print(" - " + e)
    check("파이어베이스: 콘솔 에러 0건", len(errors) == 0, len(errors))
    if fails:
        print("실패:", fails)
        raise SystemExit(1)
    print("Firebase 실시간 경로 검증 통과")


if __name__ == "__main__":
    main()
