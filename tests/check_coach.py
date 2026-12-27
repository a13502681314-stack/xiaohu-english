from pathlib import Path
from playwright.sync_api import sync_playwright
from verify_all import node_server
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p, node_server() as (port,_):
    browser=p.chromium.launch()
    for offline in [False,True]:
        page=browser.new_page(viewport={'width':360,'height':640},is_mobile=True,has_touch=True,offline=offline)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(12000)
        page.goto(next(root.glob('PEP*.html')).as_uri() if offline else f'http://127.0.0.1:{port}/')
        print(errors,page.locator('body').inner_text()[:120],flush=True)
        def press(k):
            page.locator('[data-do="'+k+'"]').tap()
        def shot(name):
            page.screenshot(path=str(root/'tests/screenshots'/('fox_'+name+'.png')))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        shot('home')
        press('free')
        press('start')
        page.wait_for_function("__SPELL_APP__.audio.telemetry.totalPlayCalls>=2")
        shot('listen')
        press('next');press('next');press('next')
        page.wait_for_function("!document.querySelector('.fox-choices').inert")
        shot('find')
        press('help')
        page.locator('.hint').tap()
        press('next')
        for j in range(2):
            page.wait_for_function("!document.querySelector('.fox-choices').inert")
            page.locator('.fox-choice').first.tap()
            if page.locator('.hint:not(.found)').count():page.locator('.hint').tap()
            press('next')
        shot('say')
        press('next')
        shot('finish')
        page.reload()
        page.locator('[data-nav="parent"]').tap()
        assert page.locator('.fox-kpi-card strong').first.inner_text() == '1'
        page.evaluate("""() => {const k='fox-english-1',d=JSON.parse(localStorage[k]);d.history.forEach(r=>r.day--);localStorage[k]=JSON.stringify(d)}""")
        page.reload()
        page.locator('#go-coach').tap()
        press('free')
        press('start')
        assert '还记得它吗' in page.inner_text('#coach')
        press('home')
        for j in range(8):
            press('free');press('group'+str(j));press('home')
        page.locator('[data-nav="study"]').tap()
        page.locator('#go-coach').tap()
        page.locator('#coach').wait_for()
        assert page.evaluate("""async()=>{const a=__SPELL_APP__.audio;return (await Promise.all(('intro find help try say done cat dog rabbit bird fish panda apple banana cake eye ear hand tiger lion monkey tree flower sun elephant fox giraffe duck bear butterfly').split(' ').map(k=>a.preloadPath('assets/audio/coach/'+k+'.mp3')))).every(b=>b?.duration>0.2)}""")
        assert not errors,errors
        print('OK offline=',offline)
        page.close()
    browser.close()

