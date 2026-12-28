"""课本冒险的触屏回归。只使用隔离浏览器中的模拟学习记录。"""
from playwright.sync_api import sync_playwright
from verify_all import ROOT, SHOT_DIR, node_server


def check(browser, url, offline):
    page = browser.new_page(viewport={"width": 360, "height": 680}, is_mobile=True,
                            has_touch=True, offline=offline)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(6000)
    page.goto(url)

    def tap(action):
        page.locator(f'[data-do="{action}"]').last.tap()

    def nav(action):
        page.locator(f'[data-nav="{action}"]').tap()

    def shot(name):
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if not offline:
            page.screenshot(path=str(SHOT_DIR / f"trail_{name}.png"))

    def guided():
        tap("trail-help")
        page.locator(".guided").tap()
        tap("trail-next")

    page.wait_for_selector(".trail-hero")
    assert page.evaluate("""() => {
        const book=SPELL_DECK_MANIFEST.units.slice(0,6);
        const entries=FOX_TRAIL.flatMap(t=>t.words.map(w=>book[t.unit-1].words.find(e=>e.word===w.word).id));
        return new Set(entries).size===107 && entries.length===107;
    }""")
    shot("home")
    assert page.locator(".trail-cover svg").count() == 6
    assert page.locator(".trail-cover svg").first.bounding_box()["width"] >= 150
    nav("parent")
    assert "表现很稳" not in page.inner_text("#coach")
    nav("coach")
    tap("trail-start")
    for w in ("eye", "ear", "hand"):
        assert page.inner_text("#coach h1") == w
        if w == "ear":
            shot("meet")
            assert page.locator(".trail-art svg").bounding_box()["width"] >= 130
        tap("trail-next")
    shot("listen")
    assert page.locator(".trail-option svg").first.bounding_box()["width"] >= 96
    for _ in range(3):
        guided()
    for _ in range(3):
        assert "再来一次" in page.inner_text("#coach")
        guided()
    tap("trail-say-1")
    assert "Touch your ear." in page.inner_text("#trail-model")
    assert page.locator(".trail-option svg").first.bounding_box()["width"] >= 70
    for width,height in [(320,568),(360,616),(390,720),(412,850),(360,680)]:
        page.set_viewport_size({"width":width,"height":height})
        assert page.evaluate("""() => {
           const action = document.querySelector('[data-do="trail-finish"]');
           return action.getBoundingClientRect().bottom <= innerHeight &&
                  document.documentElement.scrollWidth <= innerWidth;
        }"""), (width,height)
    shot("say")
    tap("trail-finish")
    tap("home")
    nav("parent")
    assert "0 个首次独立" in page.inner_text("#coach")
    # 模拟隔天。先复习这三个词，求助两次以上不加新词。
    page.evaluate("""() => {
        const k='fox-trail-1', d=JSON.parse(localStorage[k]);
        d.log.forEach(r=>r.day--); d.rounds=d.rounds.map(v=>v-1);
        localStorage[k]=JSON.stringify(d);
    }""")
    page.reload()
    page.wait_for_selector(".trail-report")
    shot("parent")
    nav("coach")
    tap("trail-start")
    for _ in range(6):
        guided()
    assert page.locator("#trail-model").count()
    tap("trail-finish")
    tap("home")
    nav("parent")
    assert "0 / 3" in page.inner_text(".trail-report")
    nav("coach")
    tap("trail-unit-2")
    tap("trail-task-5")
    assert page.inner_text("#coach h1") == "me"
    for _ in range(3):
        tap("trail-next")
    tap("trail-help")
    target = page.locator(".guided").get_attribute("data-do")
    tap("home")
    page.evaluate("""() => {
        const k='fox-trail-1', d=JSON.parse(localStorage[k]);
        d.log=[d.log.at(-1)]; d.log[0].day--; d.rounds=[];
        localStorage[k]=JSON.stringify(d);
    }""")
    page.reload()
    tap("trail-start")
    assert "老朋友集合" in page.inner_text("#coach")
    page.wait_for_function("window.__SPELL_APP__.audio.activeSources.size===0 && document.querySelector('[data-do=trail-play]')")
    tap(target)
    assert page.locator(".landed").count()
    tap("trail-next")
    assert page.inner_text("#coach h1") == "eye"
    tap("home")
    tap("free")
    tap("group0")
    assert page.inner_text(".fox-word-en") == "cat"
    tap("home")
    nav("practice")
    page.reload()
    page.wait_for_selector(".quiz-card")
    assert not errors, errors
    assert page.evaluate('window.__SPELL_APP__.audio.telemetry.fallbackUsedCount === 0')
    page.close()
    print("PASS", "offline" if offline else "local", flush=True)


if __name__ == "__main__":
    with sync_playwright() as p, node_server() as (port, _):
        b = p.chromium.launch()
        check(b, f"http://127.0.0.1:{port}/", False)
        check(b, next(ROOT.glob("PEP*.html")).as_uri(), True)
        b.close()
