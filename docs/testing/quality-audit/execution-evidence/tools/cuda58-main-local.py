import json
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8059/"
sha = "f024391d731ff930c533e3df5892a823cadaef77"
assert json.load(urlopen(url + "release.json"))["commit"] == sha
out = Path("/tmp/cuda58-raw/main-local")
out.mkdir(exist_ok=False)
with sync_playwright() as pw, (out / "local.jsonl").open("x") as log:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium",headless=True)
    try:
        for width in (390,820):
            for theme in ("light","dark"):
                page=browser.new_page(viewport={"width":width,"height":844},color_scheme=theme,reduced_motion="reduce",has_touch=True)
                try:
                    for route in ("transfers","coalescing","scan"):
                        page.goto(url+"#lesson/"+route,wait_until="domcontentloaded")
                        page.locator("#source .cm-content").wait_for()
                        assert page.evaluate("document.documentElement.dataset.theme") == theme
                        task=page.locator("#guided-title")
                        task.evaluate("el=>el.scrollIntoView({block:'start'})")
                        page.screenshot(path=out/f"{route}-{width}-{theme}-task.jpg",type="jpeg",quality=84)
                        record={"source_sha":sha,"route":route,"width":width,"theme":theme,"task":task.locator("..").inner_text()}
                        btn=page.locator(".worked-example [data-next]").filter(visible=True).first
                        if btn.count():
                            btn.evaluate("el=>el.scrollIntoView({block:'center'})")
                            btn.focus()
                            before=page.evaluate("() => ({y:scrollY,title:document.activeElement.closest('.worked-example').innerText.slice(0,600)})")
                            btn.press("Enter")
                            page.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
                            after=page.evaluate("() => ({y:scrollY,title:document.activeElement.closest('.worked-example').innerText.slice(0,600)})")
                            record["step"]={"before":before,"after":after,"same_focus":btn.evaluate("el=>el===document.activeElement"),
                                            "scroll_delta":after["y"]-before["y"]}
                            page.screenshot(path=out/f"{route}-{width}-{theme}-step.jpg",type="jpeg",quality=84)
                        log.write(json.dumps(record,ensure_ascii=False)+"\n")
                        log.flush()
                finally:
                    page.close()
    finally:
        browser.close()
