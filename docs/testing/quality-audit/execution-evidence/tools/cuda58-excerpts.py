import argparse
import json
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("sha")
parser.add_argument("out", type=Path)
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=False)
assert json.load(urlopen(args.url + "release.json"))["commit"] == args.sha

with sync_playwright() as pw, (args.out/"excerpts.jsonl").open("x") as file:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium",headless=True)
    try:
        for slug in ("scan","softmax"):
            for width in (320,390):
                for theme in ("light","dark"):
                    page = browser.new_page(viewport={"width":width,"height":844}, color_scheme=theme,
                        has_touch=True, is_mobile=True, device_scale_factor=1, reduced_motion="reduce")
                    try:
                        page.goto(args.url + "#lesson/" + slug,wait_until="domcontentloaded")
                        page.locator("#source .cm-content").wait_for()
                        assert page.evaluate("innerWidth") == width
                        notes = page.locator("#starter-notes")
                        if notes.count():
                            notes.locator(":scope > summary").press("Enter")
                        elif page.locator("#scan-reveal > summary").count():
                            page.locator("#scan-reveal > summary").press("Enter")
                        selector = "#starter-notes pre, .worked-example pre"
                        excerpts = page.locator(selector).evaluate_all("""els=>els.filter(el=>el.checkVisibility()).map(
                          el=>({name:el.getAttribute('aria-label')||el.previousElementSibling?.innerText,
                            width:el.clientWidth,full:el.scrollWidth,tabIndex:el.tabIndex,text:el.innerText,overflow:getComputedStyle(el).overflowX}))""")
                        exemplar = page.locator(selector).filter(visible=True)
                        captured = []
                        for idx, shape in enumerate(excerpts):
                            if shape["full"] <= shape["width"]:
                                continue
                            panel = exemplar.nth(idx)
                            panel.focus()
                            for _ in range(30):
                                panel.press("ArrowRight")
                            page.wait_for_timeout(260)
                            keyboard = panel.evaluate("el=>el.scrollLeft")
                            panel.evaluate("el=>{el.scrollLeft=0;el.scrollIntoView({block:'center'})}")
                            page.wait_for_timeout(100)
                            box = panel.bounding_box()
                            x = box["x"] + box["width"] - 25
                            y = box["y"] + min(box["height"] / 2, 60)
                            cdp = page.context.new_cdp_session(page)
                            cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
                            for offset in range(18,int(box["width"])-30,18):
                                cdp.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x-offset,"y":y}]})
                            cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
                            page.wait_for_timeout(260)
                            touch = panel.evaluate("el=>el.scrollLeft")
                            name=f"{slug}-{width}-{theme}-{idx}"
                            page.screenshot(path=args.out/(name+".jpg"),type="jpeg",quality=84)
                            captured.append({"index":idx,"keyboard":keyboard,"touch":touch,
                                             "maximum":shape["full"]-shape["width"],"screenshot":name+".jpg"})
                        file.write(json.dumps({"source_sha":args.sha,"route":slug,"width":width,"theme":theme,
                            "excerpts":excerpts,"scroll_trials":captured},ensure_ascii=False)+"\n")
                        file.flush()
                    finally:
                        page.close()
    finally:
        browser.close()
