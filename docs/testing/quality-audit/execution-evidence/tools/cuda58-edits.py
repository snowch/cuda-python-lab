import argparse
import json
from hashlib import sha256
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
plans = {
    "transfers": "x_host.nbytes, y_host.nbytes, result.nbytes",
    "coalescing": "result[:8, 0]",
    "divergence": "np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0)",
    "tiled-transpose": "result[0, 2]",
    "softmax": "result.sum(axis=1)"
}
slugs = ('transfers coalescing divergence reduction histogram scan tiled-transpose '
         'matmul softmax gather stencil precision sync-debug fusion').split()

with sync_playwright() as pw, (args.out / 'edits.jsonl').open('x') as report:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", headless=True)
    try:
        page = browser.new_page(viewport={"width":390,"height":844}, color_scheme="light", reduced_motion="reduce",
            service_workers="block",accept_downloads=True)
        page.add_init_script("localStorage.setItem('cuda-python-lab:code-runner-intro:3','1')")
        page.set_default_timeout(60000)

        def download():
            tools = page.locator("#editor-tools")
            if not tools.evaluate("el=>el.open"):
                tools.locator("summary").press("Enter")
            with page.expect_download() as acquired:
                page.locator("#download-source").click()
            return acquired.value.path().read_text()

        for slug in slugs:
            row = {"source_sha":args.sha,"route":slug,"browser":browser.version,"width":390,"theme":"light"}
            try:
                page.goto(args.url + "#lesson/" + slug,wait_until="domcontentloaded")
                editor = page.locator("#source .cm-content")
                editor.wait_for()
                starter = download()
                expression = plans.get(slug, 'f"First saved result: {result.flat[0]}"')
                body = starter.replace("    return result", "    print(" + expression + ")\n    return result",1)
                assert body != starter
                editor.press("Control+a")
                page.keyboard.insert_text(body)
                assert body == download()
                page.locator("#run").click()
                dismiss = page.locator("#code-runner-intro-dialog[open] [data-intro-back]")
                if dismiss.count():
                    dismiss.press("Enter")
                page.locator("#run-status").get_by_text("Ran in GPGPU-Sim.",exact=True).wait_for()
                output = page.locator("#run-output").inner_text()
                assert len(output.splitlines()) >= 2, output
                if slug not in plans:
                    assert output.splitlines()[-1].startswith("First saved result: "), output
                console = page.locator(".run-console")
                row.update({"edit":expression,"source_file":slug+".py","source_sha256":sha256(body.encode()).hexdigest(),
                            "stdout":output,"console":console.inner_text(),
                            "status":page.locator("#run-status").inner_text(),"task":page.locator("#task-action").inner_text()})
                (args.out / (slug + ".py")).write_text(body)
                (args.out / (slug + ".ptx")).write_text(page.locator("#ptx-output").text_content())
                page.locator("#console-title").evaluate("el=>el.scrollIntoView({block:'center'})")
                page.screenshot(path=args.out / (slug + ".jpg"),type="jpeg",quality=84,animations="disabled")
            except Exception as error:
                row["error"] = repr(error)
                page.screenshot(path=args.out / (slug + "-error.jpg"),type="jpeg",quality=84,animations="disabled")
            report.write(json.dumps(row,ensure_ascii=False) + "\n")
            report.flush()
            print(slug,"ERROR" if "error" in row else "captured",flush=True)
    finally:
        browser.close()
