# -*- coding: utf-8 -*-
"""
真浏览器回归测试，约 40 秒：python tests/verify_all.py

用真正的 node 服务和本机 Chrome / Edge 跑一遍，任何一项不符合就报错退出。
截图存到 tests/screenshots/，时序数据存到 tests/verification_report.json。
"""
import hashlib
import json
import os
import random
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import traceback
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import Page, TimeoutError as PlaywrightTimeout, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_single_html  # noqa: E402

SHOT_DIR = ROOT / "tests" / "screenshots"
REPORT_PATH = ROOT / "tests" / "verification_report.json"
MANIFEST = json.loads((ROOT / "data" / "deck_manifest.json").read_text(encoding="utf-8"))

BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]
READY = "() => window.__SPELL_APP__ && document.getElementById('pool-status').hidden"


def verify(cond, message: str) -> None:
    if not cond:
        raise AssertionError(message)


@contextmanager
def node_server(root: Path = ROOT):
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    proc = subprocess.Popen(
        ["node", str(root / "scripts" / "server.js"), str(port)],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        for _ in range(100):
            try:
                socket.create_connection(("127.0.0.1", port), 0.3).close()
                break
            except OSError:
                time.sleep(0.05)
        else:
            raise RuntimeError("node 服务没有启动")
        yield port, proc
    finally:
        proc.kill()
        proc.wait()


@contextmanager
def open_page(url: str, width: int = 1400, height: int = 940, phone: bool = False, offline: bool = False):
    """打开页面并等声音加载完。结束时确认全程没有报错，也没有退回浏览器自带的朗读。"""
    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=next(b for b in BROWSERS if os.path.exists(b)),
            headless=True, args=["--no-proxy-server"],
        )
        context = browser.new_context(
            viewport={"width": width, "height": height}, device_scale_factor=2, is_mobile=phone, has_touch=phone,
        )
        context.set_offline(offline)
        page = context.new_page()
        page.on("pageerror", lambda err: problems.append(str(err)))
        page.on("console", lambda msg: problems.append(msg.text) if msg.type in ("error", "warning") else None)
        page.goto(url + "#cards")
        page.wait_for_function(READY, timeout=20000)
        yield page
        fallback = page.evaluate("() => __SPELL_APP__.audio.telemetry.fallbackUsedCount")
        browser.close()
    verify(not problems, f"页面报错：{problems}")
    verify(fallback == 0, "有录音没加载到，用了浏览器自带的朗读")


def card(page: Page, word: str) -> dict:
    return page.evaluate(
        """w => {
            const el = document.querySelector(`.word-card[data-word="${w}"]`);
            return { state: el.dataset.fsmState, meaning: el.dataset.meaningVisible === 'true', read: el.classList.contains('is-read') };
        }""",
        word,
    )


def select_starter(page: Page) -> None:
    # 这些用例以 one 和 afternoon 为样本，正式首页已改为课内第一单元。
    if page.is_visible("#phone-unit"):
        page.select_option("#phone-unit", "starter-showcase")
    else:
        page.locator('[data-unit-id="starter-showcase"].unit-tab').click()


def play_card(page: Page, word: str) -> None:
    page.locator(f'.word-card[data-word="{word}"] .speaker-btn').click()


def wait_card(page: Page, word: str, condition: str, timeout: int = 12000) -> None:
    page.wait_for_function(
        f"""w => {{ const d = document.querySelector(`.word-card[data-word="${{w}}"]`).dataset; return {condition}; }}""",
        arg=word, timeout=timeout,
    )


# ---------------------------------------------------------------------------
def check_audio_files() -> str:
    audio = MANIFEST["audio"]
    clips = [m for group in audio.values() for m in group.values()]
    for m in clips:
        path = ROOT / m["path"]
        verify(path.is_file(), f"缺文件：{m['path']}")
        verify(hashlib.md5(path.read_bytes()).hexdigest()[:8] == m["v"], f"文件和清单对不上，重新运行 build_assets.py：{m['path']}")
    verify(len(audio["letters"]) == 26, "单字母不足 26 个")
    for ch, m in audio["letters"].items():
        verify(300 <= m["durationMs"] <= 900, f"单字母 {ch} 时长异常（可能切进了别的内容）：{m['durationMs']}ms")
    for word in (w for u in MANIFEST["units"] for w in u["words"]):
        marks, total = word["spellAudio"]["marksMs"], word["spellAudio"]["durationMs"]
        verify(len(marks) == len(word["letters"]), f"{word['word']} 的字母时间点数量不对")
        gaps = [b - a for a, b in zip(marks, marks[1:] + [total])]
        verify(min(gaps) >= 90, f"{word['word']} 的字母时间点太挤或顺序乱了：{marks}")
    return f"{len(clips)} 段录音齐全，和清单一致"


def check_card_flow() -> str:
    with node_server() as (port, _), open_page(f"http://127.0.0.1:{port}/?debug") as page:
        select_starter(page)
        page.screenshot(path=SHOT_DIR / "01_unit_overview.png")

        play_card(page, "one")
        wait_card(page, "one", "d.fsmState === 'LETTER_BY_LETTER' && d.activeLetterIndex === '1'")
        page.wait_for_timeout(140)  # 等弹起动画到位
        verify(not card(page, "one")["meaning"], "还在拼字母，中文就露出来了")
        page.screenshot(path=SHOT_DIR / "02_one_mid_letter_N.png")
        wait_card(page, "one", "d.fsmState === 'COMPLETE'")
        verify(card(page, "one")["meaning"], "播完了中文没有揭晓")
        one_log = page.evaluate("() => __SPELL_APP__.sequencer.lastCompletedLog")
        page.click("#btn-toggle-telemetry")
        page.wait_for_timeout(150)
        page.screenshot(path=SHOT_DIR / "03_one_complete_revealed.png")
        page.click("#btn-toggle-telemetry")

        page.locator('.word-card[data-word="one"] .letter-tile').nth(1).click()
        page.wait_for_timeout(1000)
        verify(card(page, "one") == {"state": "IDLE", "meaning": True, "read": True}, "点单个字母后，已揭晓的中文又被遮住了")

        play_card(page, "afternoon")
        wait_card(page, "afternoon", "d.fsmState === 'COMPLETE'")
        verify(not card(page, "one")["meaning"], "点了别的词，上一张卡没有复位")
        long_log = page.evaluate("() => __SPELL_APP__.sequencer.lastCompletedLog")

        late = 0
        for log, targets in ((one_log, "[O] [N] [E] one 一"), (long_log, "[A] [F] [T] [E] [R] [N] [O] [O] [N] afternoon 下午")):
            verify(" ".join(b["target"] for b in log["beats"]) == targets, f"播放顺序不对：{log['beats']}")
            late = max(late, *(b["syncDeltaMs"] for b in log["beats"]))
            verify(late <= 60, f"{log['word']} 的字母和声音差了 {late}ms")
        first_ms = one_log["beats"][0]["firstBeatLatencyMs"]
        verify(first_ms < 30, f"点下去 {first_ms}ms 才开始播")

        # 记录：切单元、刷新都不丢，也能清空
        def progress() -> str:
            return page.inner_text("#unit-progress")
        verify(progress() == "已点读 2 / 10", f"进度不对：{progress()}")
        page.locator(".unit-tab").nth(1).click()
        select_starter(page)
        verify(card(page, "one")["read"], "切换单元后已点读标记丢了")
        page.reload()
        page.wait_for_function(READY)
        select_starter(page)
        verify(progress() == "已点读 2 / 10" and card(page, "one")["read"], "刷新后进度丢了")
        page.once("dialog", lambda d: d.accept())
        page.click("#btn-clear-progress")
        verify(progress() == "已点读 0 / 10", "清空记录没有生效")

        # 连播：能自动走到第二张，再按一次就停
        page.click("#btn-unit-autoplay")
        wait_card(page, "two", "d.fsmState === 'LETTER_BY_LETTER'")
        verify("停止" in page.inner_text("#btn-unit-autoplay"), "连播时按钮没有变成停止")
        page.click("#btn-unit-autoplay")
        verify(page.evaluate("() => __SPELL_APP__.audio.activeSources.size") == 0, "停止连播后还有声音")
        page.wait_for_timeout(700)
        verify(card(page, "two")["state"] == "IDLE", "停止连播后又继续播了")

    REPORT_PATH.write_text(json.dumps({"one": one_log, "afternoon": long_log}, ensure_ascii=False, indent=2), encoding="utf-8")
    return f"字母、整词、中文依次出现，字母和声音最多差 {late:.0f}ms；进度刷新不丢；连播可随时停"


def check_rapid_taps() -> str:
    """乱点 50 下（同一个词、不同词、单个字母混着来），任何时刻都只能有一个声音，最后不能卡住。"""
    rng = random.Random(20261223)
    words = ["one", "two", "three", "cat", "dog", "apple", "rabbit", "elephant", "afternoon", "grandfather"]
    with node_server() as (port, _), open_page(f"http://127.0.0.1:{port}/") as page:
        select_starter(page)
        play_card(page, "one")
        page.evaluate(
            """() => { window.__maxSources = 0;
                window.__probe = setInterval(() => { __maxSources = Math.max(__maxSources, __SPELL_APP__.audio.activeSources.size); }, 5); }"""
        )
        for i in range(50):
            word = "one" if i < 15 else rng.choice(words)
            target = ".letter-tile" if i >= 30 and i % 2 == 0 else ".speaker-btn"
            page.evaluate("s => document.querySelector(s).click()", f'.word-card[data-word="{word}"] {target}')
            page.wait_for_timeout(40)
        page.wait_for_function(
            "() => __SPELL_APP__.audio.activeSources.size === 0 && ['IDLE', 'COMPLETE'].includes(__SPELL_APP__.sequencer.currentState)",
            timeout=15000,
        )
        page.wait_for_timeout(200)
        result = page.evaluate(
            """() => { clearInterval(__probe); return {
                maxSources: Math.max(__maxSources, __SPELL_APP__.audio.telemetry.maxConcurrentSources),
                litTiles: document.querySelectorAll('.letter-tile.is-active').length,
                stuckCards: [...document.querySelectorAll('.word-card')].filter(c => !['IDLE', 'COMPLETE'].includes(c.dataset.fsmState)).length,
            }; }"""
        )
    verify(result == {"maxSources": 1, "litTiles": 0, "stuckCards": 0}, f"乱点后状态不对：{result}")
    return "乱点 50 下，始终只有一个声音，没有卡住的卡片"


def check_quiz() -> str:
    with node_server() as (port, _), open_page(f"http://127.0.0.1:{port}/") as page:
        done = "() => document.querySelector('.quiz-card').dataset.quizCompleted === 'true'"
        select_starter(page)
        page.click('.word-card[data-word="one"] [data-action="quiz"]')
        page.wait_for_selector('.quiz-card[data-quiz-word="one"]')
        verify(not page.is_visible("#btn-unit-autoplay") and not page.is_visible("#btn-disclosure"), "闯关时还露着点读用的按钮")
        page.wait_for_timeout(200)
        page.screenshot(path=SHOT_DIR / "04_practice_missing_letter.png")

        page.locator(".quiz-option-tile").filter(has_not_text="N").first.click()
        verify(page.locator(".quiz-option-tile.is-wrong").count() == 1 and not page.evaluate(done), "点错字母没有提示")
        page.locator(".quiz-option-tile").filter(has_text="N").click()
        verify(page.evaluate(done), "补对字母后没有过关")
        verify("这回补对" in page.inner_text(".feedback-win"), "试错后误记成一次答对")

        page.click('[data-submode="scramble"]')
        page.click('[data-quiz-idx="2"]')
        for ch in "THREE":
            page.locator(".quiz-option-tile:not(.is-used)").filter(has_text=ch).first.click()
        verify(page.evaluate(done), "拼全词 three 没有过关")

        page.reload()
        page.wait_for_function(READY)
        select_starter(page)
        page.click("#btn-mode-practice")
        verify(page.locator(".quiz-word-chip.is-solved").count() == 2, "刷新后闯关记录丢了")
    return "补字母、拼全词都能过关，点错有提示，记录刷新不丢"


def check_phone_layout() -> str:
    """扣掉浏览器地址栏后的手机屏：所有词卡字母完整，所有闯关题连同“下一词”一屏放得下。"""
    measure = """async () => {
        const app = __SPELL_APP__, bad = [];
        app.practice.playPromptAudio = () => {};
        const inside = (el, box) => { const r = el.getBoundingClientRect(); return r.left >= box.left && r.right <= box.right; };
        for (const unit of app.units) {
            app.switchViewMode('study');
            app.selectUnit(unit.unitId);
            for (const c of document.querySelectorAll('.word-card')) {
                const box = c.getBoundingClientRect();
                const tiles = [...c.querySelectorAll('.letter-tile')];
                if (!tiles.every((t) => inside(t, box) && t.offsetWidth >= 40)) bad.push(`词卡 ${c.dataset.word}`);
            }
            app.switchViewMode('practice');
            for (const mode of ['missing', 'scramble']) {
                app.practice.setSubMode(mode);
                app.practice.words.forEach((w, i) => {
                    app.practice.selectWordByIndex(i);
                    app.renderPracticeStage();
                    if (document.querySelector('#btn-quiz-next').getBoundingClientRect().bottom > document.querySelector('.app-tabbar').getBoundingClientRect().top) bad.push(`闯关 ${mode} ${w.word}`);
                });
            }
            if (document.documentElement.scrollWidth > innerWidth) bad.push(`${unit.badge} 出现横向滚动`);
        }
        return { bad, header: document.querySelector('.top-console').offsetHeight / innerHeight };
    }"""
    for width, height in ((360, 616), (390, 664)):
        with node_server() as (port, _), open_page(f"http://127.0.0.1:{port}/", width, height, phone=True) as page:
            page.screenshot(path=SHOT_DIR / f"05_phone_{width}_cards.png")
            page.tap('[data-nav="practice"]')
            page.wait_for_timeout(200)
            page.screenshot(path=SHOT_DIR / f"06_phone_{width}_quiz.png")
            result = page.evaluate(measure)
            # 从下面的卡片去闯关再回来，停在原位；换单元从头看
            page.tap('[data-nav="study"]')
            page.evaluate("() => scrollTo(0, document.body.scrollHeight)")
            before = page.evaluate("() => scrollY")
            page.tap('[data-nav="practice"]')
            quiz_at = page.evaluate("() => scrollY")
            page.tap('[data-nav="study"]')
            back = page.evaluate("() => scrollY")
            page.select_option("#phone-unit", "pep3a-unit3")
            unit_at = page.evaluate("() => scrollY")
            verify((quiz_at, back, unit_at) == (0, before, 0), f"页面停的位置不对：{before} -> 闯关 {quiz_at} -> 回来 {back} -> 换单元 {unit_at}")
            # 滑到底再点连播，第一张卡要滚到顶栏下面的可见处
            page.evaluate("() => scrollTo(0, document.body.scrollHeight)")
            page.tap("#btn-unit-autoplay")
            visible = True
            try:
                page.wait_for_function(
                    "() => document.querySelector('.word-card').getBoundingClientRect().top >= document.querySelector('.top-console').getBoundingClientRect().bottom",
                    timeout=5000,
                )
            except PlaywrightTimeout:
                visible = False
        verify(visible, "连播时第一张卡被顶栏盖住")
        verify(not result["bad"], f"{width}x{height} 放不下：{result['bad'][:8]}")
        verify(result["header"] <= 0.22, f"{width}x{height} 顶栏占了 {result['header']:.0%}")
    return "360 和 390 宽的手机上，全部词卡和闯关题都放得下"


def check_audio_refresh() -> str:
    """重录过的音频，刷新页面就要用上；没变的继续走缓存，不重复下载。"""
    clip = MANIFEST["audio"]["letters"]["o"]
    other = MANIFEST["audio"]["words"]["elephant"]
    duration = f"() => __SPELL_APP__.audio.bufferPool.get('{clip['path']}').duration * 1000"
    downloaded = """() => performance.getEntriesByType('resource')
        .filter((r) => r.name.includes('.mp3') && r.transferSize > 0).map((r) => r.name.split('/').pop().split('?')[0])"""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        site = Path(tmp) / "site"
        shutil.copytree(ROOT, site, ignore=shutil.ignore_patterns("tests", "__pycache__", build_single_html.OUT_HTML.name))
        with node_server(site) as (port, _), open_page(f"http://127.0.0.1:{port}/") as page:
            verify(abs(page.evaluate(duration) - clip["durationMs"]) < 30, "一开始加载的就不对")
            # 模拟重录字母 O：文件名不变，内容换掉，清单里的指纹跟着变
            shutil.copyfile(site / other["path"], site / clip["path"])
            deck = site / "js" / "deck_data.js"
            deck.write_text(deck.read_text(encoding="utf-8").replace(clip["v"], other["v"]), encoding="utf-8")
            page.reload()
            page.wait_for_function(READY)
            verify(abs(page.evaluate(duration) - other["durationMs"]) < 30, "重录后刷新，放的还是旧录音")
            # Service Worker 响应的 transferSize 可以为零。另核对新版本确实进入了缓存。
            if page.evaluate("!!navigator.serviceWorker.controller"):
                page.wait_for_function("""async v => (await caches.match(
                    new URL('assets/audio/letters/o.mp3?v=' + v, location.href))) !== undefined""",
                    arg=other["v"], timeout=4000)
                verify(not set(page.evaluate(downloaded)) - {"o.mp3"}, "刷新时下载了无关的录音")
            else:
                verify(page.evaluate(downloaded) == ["o.mp3"], "新版本未正确下载")
    return "重录后刷新立即用上新录音，其余走缓存"


def check_server() -> str:
    with node_server() as (port, proc):
        def status(target: str, extra: str = "") -> int:
            with socket.create_connection(("127.0.0.1", port), 3) as s:
                s.sendall(f"GET {target} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n{extra}\r\n".encode())
                return int(s.recv(64).split()[1])
        cases = [("/", 200), ("/qr", 200), ("/nope", 404), ("/assets", 404), ("/%", 400), ("/%00", 400),
                 ("/../x.txt", 403), (f"/../{ROOT.name}2/x.txt", 403), ("/..%5c..%5cx.txt", 403)]
        for target, want in cases:
            got = status(target)
            verify(got == want, f"{target} 应返回 {want}，实际 {got}")
        status("/index.html", "Range: bytes=99999999-\r\n")
        time.sleep(0.2)
        verify(proc.poll() is None, "服务被坏网址弄崩了")
    return "坏网址、越界路径都挡得住，服务不会崩"


def check_offline_html() -> str:
    path = build_single_html.OUT_HTML
    verify(path.is_file() and path.read_text(encoding="utf-8") == build_single_html.render(),
           "离线单页版不是最新的，运行 python scripts/build_single_html.py")
    with open_page(path.as_uri(), 390, 664, phone=True, offline=True) as page:
        select_starter(page)
        page.locator('.word-card[data-word="one"] .speaker-btn').tap()
        wait_card(page, "one", "d.fsmState === 'COMPLETE'")
        verify(not page.is_visible("#btn-mobile-qr"), "离线版里不该有扫码按钮")
    return f"断网打开能完整点读（{path.stat().st_size / 1048576:.1f} MB）"


def main() -> None:
    SHOT_DIR.mkdir(parents=True, exist_ok=True)
    failed = 0

    def run(check) -> None:
        nonlocal failed
        t0 = time.time()
        try:
            print(f"通过  {check.__name__[6:]:<14}{check()}  ({time.time() - t0:.0f}s)", flush=True)
        except Exception as exc:
            failed += 1
            detail = str(exc) if isinstance(exc, AssertionError) else traceback.format_exc()
            print(f"失败  {check.__name__[6:]:<14}{detail}", flush=True)

    run(check_audio_files)
    run(check_card_flow)  # 要量声音和画面的时间差，单独跑，不和别的抢 CPU
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(run, [check_rapid_taps, check_offline_html, check_phone_layout, check_quiz, check_audio_refresh, check_server]))

    print("\n全部通过" if not failed else f"\n{failed} 项失败", flush=True)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
