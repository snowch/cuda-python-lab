import argparse
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("sha")
parser.add_argument("out", type=Path)
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=False)
release = json.load(urlopen(args.url + "release.json"))
assert release["commit"] == args.sha
with (args.out / "zoom.jsonl").open("x") as log, TemporaryDirectory(prefix="cuda58-zoom-") as profile, sync_playwright() as pw:
    context = pw.chromium.launch_persistent_context(profile, executable_path="/usr/bin/chromium",
        headless=True, no_viewport=True, args=["--window-size=1440,960"])
    try:
        settings = context.pages[0]
        settings.goto("chrome://settings/appearance")
        settings.evaluate("chrome.settingsPrivate.setDefaultZoom(2)")
        for slug in ("transfers","scan","softmax"):
            for theme in ("light","dark"):
                page = context.new_page()
                page.emulate_media(color_scheme=theme, reduced_motion="reduce")
                page.goto(args.url + "#lesson/" + slug, wait_until="domcontentloaded")
                page.locator("#source .cm-content").wait_for()
                page.wait_for_function("devicePixelRatio === 2")
                task = page.locator("#task-action")
                if task.is_visible():
                    task.evaluate("el=>el.scrollIntoView({block:'center'})")
                else:
                    page.locator("#prediction").evaluate("el=>el.scrollIntoView({block:'center'})")
                page.evaluate("() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
                page.bring_to_front()
                metrics = page.evaluate("""() => ({
                    pixelRatio:devicePixelRatio, width:innerWidth, root:document.documentElement.scrollWidth,
                    height:innerHeight, theme:document.documentElement.dataset.theme,
                    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
                    task:document.querySelector('#task-action').innerText,
                    keyboardTargets:[...document.querySelectorAll('.worked-example [data-next]')]
                        .filter(el=>el.checkVisibility()).map(el=>el.getAttribute('aria-label') || el.innerText)
                })""")
                assert metrics["theme"] == theme and metrics["reduced"]
                cdp = context.new_cdp_session(page)
                image = cdp.send("Page.captureScreenshot", {"format":"jpeg","quality":84,"fromSurface":False})
                stem = slug + "-" + theme + "-200-percent"
                (args.out / (stem + ".jpg")).write_bytes(base64.b64decode(image["data"]))
                log.write(json.dumps({"source_sha":args.sha,"route":slug,"browser":context.browser.version,
                                      "screen":stem + ".jpg",**metrics},ensure_ascii=False) + "\n")
                log.flush()
                cdp.detach()
                page.close()
    finally:
        context.close()
