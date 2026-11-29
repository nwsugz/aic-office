#!/usr/bin/env python3
"""AIC 사무실 비서실 채팅방 — Playwright E2E 검증.

- 로컬 HTTP 서버를 띄워 데스크톱(1280x800)·모바일(390x844)에서 실제 클릭 검증
- @ 자동완성, 메시지 전송, 멘션 필터, 발신자 기억, 설정 모달, 기존 탭 회귀
- 콘솔 에러 / pageerror 0건 확인, 스크린샷 저장

실행: python3 tests/e2e_chat.py [--url http://127.0.0.1:8765/index.html]
"""
import functools
import http.server
import os
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8765
BASE = "http://127.0.0.1:%d/index.html" % PORT
SHOTS = ROOT

failures = []
checks = []


def check(name, cond, extra=""):
    checks.append((name, bool(cond), extra))
    if not cond:
        failures.append(name + ((" — " + str(extra)) if extra else ""))
    print(("PASS " if cond else "FAIL ") + name + ((" | " + str(extra)) if extra else ""))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def serve():
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


class Collector:
    def __init__(self, page, label):
        self.page = page
        self.label = label
        self.errors = []
        page.on("console", self._console)
        page.on("pageerror", self._pageerror)
        page.on("requestfailed", self._failed)

    def _console(self, msg):
        if msg.type == "error":
            self.errors.append("%s console.error: %s" % (self.label, msg.text))

    def _pageerror(self, err):
        self.errors.append("%s pageerror: %s" % (self.label, err))

    def _failed(self, req):
        url = req.url
        if "favicon" in url:
            return
        self.errors.append("%s requestfailed: %s (%s)" % (self.label, url, req.failure))


def msg_texts(page):
    return page.eval_on_selector_all(
        "#chatLog .msg__bubble", "els => els.map(e => e.innerText)"
    )


def run_desktop(browser, console_errors):
    ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    page = ctx.new_page()
    col = Collector(page, "desktop")
    page.goto(BASE, wait_until="load")
    page.wait_for_selector("#panel-map .badge", timeout=5000)
    page.wait_for_timeout(400)

    check("데스크톱: 탭 6개", page.locator("nav.tabs .tab").count() == 6,
          page.locator("nav.tabs .tab__ico").count())
    check("데스크톱: 채팅 탭 라벨", "비서실 채팅" in page.locator('.tab[data-tab="chat"]').inner_text())

    # 배지가 떠다니는 애니메이션 중에는 클릭이 흔들려서, 움직임을 끄고 클릭한다(기존 기능 검증 겸)
    page.click("#motionChip")
    page.wait_for_timeout(150)
    check("데스크톱: 움직임 OFF 동작", "#app.motion-off" and page.evaluate("() => document.getElementById('app').classList.contains('motion-off')"))

    # 오피스 맵 → 비서실 카드 CTA
    page.click('.badge[data-room="hq"]', force=True)
    page.wait_for_timeout(200)
    check("데스크톱: 비서실 카드 CTA", page.locator(".detail__cta").count() == 1)
    check("데스크톱: 맵 채팅 버튼", page.locator("#mapChatBtn").is_visible())
    page.screenshot(path=os.path.join(SHOTS, "preview-chat-map-entry.png"))
    page.click(".detail__cta", force=True)
    page.wait_for_selector("#panel-chat:not([hidden])", timeout=3000)
    check("데스크톱: CTA로 채팅방 진입", page.locator("#panel-chat").is_visible())

    # 시드 메시지 + 멘션 뱃지
    page.wait_for_timeout(300)
    seeded = msg_texts(page)
    check("데스크톱: 시드 메시지 4건", len(seeded) == 4, len(seeded))
    check("데스크톱: 멘션 하이라이트 렌더", page.locator("#chatLog .mention").count() >= 5,
          page.locator("#chatLog .mention").count())
    check("데스크톱: 로컬 배지", "로컬 미리보기 모드" in page.locator("#chatStatus").inner_text())
    check("데스크톱: 참여자 4명 표시", page.locator("#chatPeople .chat-people__item").count() == 4,
          page.locator("#chatPeople .chat-people__item").count())

    # @ 자동완성
    inp = page.locator("#chatInput")
    inp.click()
    inp.type("@", delay=40)
    page.wait_for_selector("#mentionPop:not([hidden])", timeout=2000)
    items = page.locator("#mentionPop .mention-pop__item")
    check("데스크톱: @ 자동완성 4개", items.count() == 4, items.count())
    check("데스크톱: 자동완성 첫 항목 활성", "is-active" in (items.nth(0).get_attribute("class") or ""))
    page.screenshot(path=os.path.join(SHOTS, "preview-chat-mention-popup.png"))
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    page.wait_for_timeout(150)
    check("데스크톱: 키보드로 멘션 삽입", inp.input_value().strip() == "@도현", repr(inp.input_value()))
    check("데스크톱: 삽입 후 팝업 닫힘", page.locator("#mentionPop").is_hidden())
    inp.fill("")

    # 빠른 멘션 버튼
    page.click('.quick-mention[data-mention="피뇨"]')
    check("데스크톱: 빠른 멘션 버튼", "@피뇨" in inp.input_value(), repr(inp.input_value()))

    # 메시지 전송
    dictation = "@피뇨 태스킷 크몽 등록 초안 오늘 보여줘"
    inp.fill(dictation)
    page.click("#chatSend")
    page.wait_for_timeout(300)
    after = msg_texts(page)
    check("데스크톱: 메시지 전송", len(after) == 5 and dictation in after[-1], len(after))
    check("데스크톱: 내 메시지 정렬(오른쪽)", page.locator("#chatLog .msg--mine").count() >= 1)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(250)
    page.screenshot(path=os.path.join(SHOTS, "preview-chat-room.png"))

    # 멘션 필터
    page.click('.chat-filter[data-filter="도현"]')
    page.wait_for_timeout(200)
    filtered = msg_texts(page)
    check("데스크톱: @도현 필터 적용", bool(filtered) and all("@도현" in t for t in filtered), len(filtered))
    check("데스크톱: 필터 결과가 전체보다 적음", len(filtered) < len(after), "%d < %d" % (len(filtered), len(after)))
    page.screenshot(path=os.path.join(SHOTS, "preview-chat-filter.png"))
    page.click('.chat-filter[data-filter="전체"]')
    page.wait_for_timeout(150)
    check("데스크톱: 전체 필터 복귀", len(msg_texts(page)) == len(after))

    # 발신자 선택 + localStorage 기억
    page.click('.chat-who__btn[data-sender="도현"]')
    page.wait_for_timeout(150)
    stored = page.evaluate("() => localStorage.getItem('aic.chat.sender.v1')")
    check("데스크톱: 발신자 저장", stored is not None and "도현" in stored, stored)
    page.reload(wait_until="load")
    page.wait_for_selector("#panel-map .badge", timeout=5000)
    page.click('.tab[data-tab="chat"]')
    page.wait_for_selector("#chatLog .msg", timeout=5000)
    page.wait_for_timeout(250)
    check("데스크톱: 새로고침 후 발신자 유지",
          "is-active" in (page.locator('.chat-who__btn[data-sender="도현"]').get_attribute("class") or ""))
    check("데스크톱: 새로고침 후 메시지 유지", len(msg_texts(page)) == 5, len(msg_texts(page)))
    page.click('.chat-who__btn[data-sender="현주"]')
    page.wait_for_timeout(150)

    # 설정 모달
    page.click("#chatSettingsBtn")
    page.wait_for_selector("#chatSettings:not([hidden])", timeout=2000)
    check("데스크톱: 설정 모달 열림", page.locator("#chatSettings").is_visible())
    check("데스크톱: Firebase 가이드 포함", "Realtime Database" in page.locator(".modal__guide").inner_text())
    page.screenshot(path=os.path.join(SHOTS, "preview-chat-settings.png"))
    page.click("#chatTestConfig")
    page.wait_for_timeout(200)
    check("데스크톱: 빈 URL 테스트 안내", "로컬" in page.locator("#chatTestResult").inner_text())
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    check("데스크톱: ESC로 모달 닫힘", page.locator("#chatSettings").is_hidden())

    # 설정 저장(빈 URL) → 로컬 유지
    page.click("#chatSettingsBtn")
    page.click("#chatSaveConfig")
    page.wait_for_timeout(700)
    check("데스크톱: 로컬 모드 유지", "로컬 미리보기 모드" in page.locator("#chatStatus").inner_text())

    # 두 탭 간 로컬 실시간 동기화
    page2 = ctx.new_page()
    Collector(page2, "desktop-tab2")
    page2.goto(BASE, wait_until="load")
    page2.click('.tab[data-tab="chat"]')
    page2.wait_for_selector("#chatLog .msg", timeout=3000)
    inp.fill("두 탭 동기화 확인 메시지")
    page.click("#chatSend")
    try:
        page2.wait_for_selector("text=두 탭 동기화 확인 메시지", timeout=4000)
        synced = True
    except Exception:
        synced = False
    check("데스크톱: 다른 탭에 즉시 반영", synced)
    page2.close()

    # 기존 기능 회귀
    page.click('.tab[data-tab="meeting"]')
    page.wait_for_timeout(200)
    check("회귀: 회의실 안건", page.locator("#agendaList li").count() >= 5, page.locator("#agendaList li").count())
    page.click('.tab[data-tab="work"]')
    page.wait_for_timeout(200)
    tasks = page.locator("#taskList .task")
    check("회귀: 작업실 태스크", tasks.count() == 10, tasks.count())
    tasks.nth(0).locator("input[type=checkbox]").check()
    page.wait_for_timeout(200)
    check("회귀: 태스크 체크 저장", "is-done" in (page.locator("#taskList .task").nth(0).get_attribute("class") or ""))
    page.locator("#taskList .task").nth(0).locator("input[type=checkbox]").uncheck()
    page.click('.tab[data-tab="dept"]')
    page.wait_for_timeout(200)
    check("회귀: 부서현황 카드", page.locator("#deptGrid .dept").count() == 4, page.locator("#deptGrid .dept").count())
    page.click('.tab[data-tab="memo"]')
    page.wait_for_timeout(150)
    page.fill("#memoInput", "회귀 테스트 메모")
    page.click("#memoForm button[type=submit]")
    page.wait_for_timeout(200)
    check("회귀: 메모 추가", "회귀 테스트 메모" in page.locator("#memoList").inner_text())
    page.locator("#memoList .memo-item").first.locator("button").click()
    page.wait_for_timeout(150)
    check("회귀: 메모 삭제", "회귀 테스트 메모" not in page.locator("#memoList").inner_text())

    # 딥링크
    page.goto(BASE + "?tab=chat", wait_until="load")
    page.wait_for_timeout(500)
    check("데스크톱: ?tab=chat 딥링크", page.locator("#panel-chat").is_visible())

    console_errors.extend(col.errors)
    ctx.close()


def run_mobile(browser, console_errors):
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
        device_scale_factor=2,
        user_agent=("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
                    "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"),
    )
    page = ctx.new_page()
    col = Collector(page, "mobile")
    page.goto(BASE, wait_until="load")
    page.wait_for_selector("#panel-map .badge", timeout=5000)
    page.wait_for_timeout(400)

    overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    check("모바일: 가로 스크롤 없음", overflow <= 1, overflow)

    page.click('.tab[data-tab="chat"]')
    page.wait_for_selector("#panel-chat:not([hidden])", timeout=3000)
    page.wait_for_timeout(300)
    check("모바일: 채팅방 진입", page.locator("#panel-chat").is_visible())
    check("모바일: 가로 스크롤 없음(채팅)", page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth") <= 1)

    # 탭 라벨이 잘리지 않는지
    label_box = page.locator('.tab[data-tab="chat"]').bounding_box()
    check("모바일: 채팅 탭 높이", label_box is not None and label_box["height"] > 30, label_box)

    inp = page.locator("#chatInput")
    inp.click()
    inp.type("@", delay=60)
    page.wait_for_selector("#mentionPop:not([hidden])", timeout=2000)
    check("모바일: @ 자동완성", page.locator("#mentionPop .mention-pop__item").count() == 4)
    page.locator('#mentionPop .mention-pop__item[data-mention="도키"]').click()
    page.wait_for_timeout(200)
    check("모바일: 자동완성 탭 삽입", "@도키" in inp.input_value(), repr(inp.input_value()))

    page.click('.quick-mention[data-mention="현주"]')
    inp.type("오늘 저녁 일정 확인해줘")
    page.click("#chatSend")
    page.wait_for_timeout(300)
    texts = msg_texts(page)
    check("모바일: 메시지 전송", len(texts) == 5 and "오늘 저녁 일정 확인해줘" in texts[-1], len(texts))
    check("모바일: 필터 칩 줄바꿈", page.evaluate("() => { const f = document.querySelector('#chatFilters'); return f.scrollWidth <= f.clientWidth + 1; }"))
    page.evaluate("document.querySelector('.chat-card').scrollIntoView({block: 'start'})")
    page.evaluate("document.getElementById('chatLog').scrollTop = 0")
    page.wait_for_timeout(250)
    page.screenshot(path=os.path.join(SHOTS, "preview-chat-room-mobile.png"))

    page.click('.chat-filter[data-filter="피뇨"]')
    page.wait_for_timeout(200)
    filtered = msg_texts(page)
    check("모바일: 멘션 필터", bool(filtered) and all("@피뇨" in t for t in filtered), len(filtered))

    page.click("#chatSettingsBtn")
    page.wait_for_selector("#chatSettings:not([hidden])", timeout=2000)
    modal_ok = page.evaluate("() => { const p = document.querySelector('.modal__panel'); return p.scrollHeight <= p.clientHeight + 4 || getComputedStyle(p).overflowY === 'auto'; }")
    check("모바일: 설정 모달 스크롤 가능", modal_ok)
    page.screenshot(path=os.path.join(SHOTS, "preview-chat-settings-mobile.png"))
    page.click("#chatSettingsClose")

    console_errors.extend(col.errors)
    ctx.close()


def main():
    httpd = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            errors = []
            run_desktop(browser, errors)
            run_mobile(browser, errors)
            browser.close()
    finally:
        httpd.shutdown()

    print("\n=== 콘솔/페이지 에러 %d건 ===" % len(errors))
    for e in errors:
        print(" - " + e)
    check("콘솔 에러 0건", len(errors) == 0, len(errors))

    total = len(checks)
    passed = sum(1 for _, ok, _ in checks if ok)
    print("\n결과: %d/%d 통과" % (passed, total))
    if failures:
        print("실패 목록:")
        for f in failures:
            print(" - " + f)
        sys.exit(1)
    print("전체 통과")


if __name__ == "__main__":
    main()
