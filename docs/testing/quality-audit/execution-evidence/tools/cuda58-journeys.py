import argparse
import json
from hashlib import sha256
from pathlib import Path
from time import monotonic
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
(args.out / "release.json").write_text(json.dumps(release, indent=2) + "\n")
forbidden_errors = []
record = (args.out / "journeys.jsonl").open("x", encoding="utf-8")


def note(kind, **fields):
    data = {"source_sha": args.sha, "kind": kind, **fields}
    record.write(json.dumps(data, ensure_ascii=False) + "\n")
    record.flush()
    print(kind, fields.get("route", ""), fields.get("name", ""), flush=True)


def snap(page, name, target=None):
    if target:
        target.evaluate("(el) => el.scrollIntoView({block:'center',inline:'nearest'})")
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    page.screenshot(path=args.out / (name + ".jpg"), type="jpeg", quality=84, animations="disabled")


def locked(page, selector):
    loc = page.locator(selector)
    if loc.count() and not loc.evaluate("(el) => el.open"):
        loc.locator(":scope > summary").press("Enter")


def status(page):
    return page.locator("#run-status").inner_text()


def load(page, slug):
    page.goto(args.url + "#lesson/" + slug, wait_until="domcontentloaded")
    page.locator("#source .cm-content").wait_for()
    page.locator("#task-action").wait_for(state="attached")
    assert page.evaluate("document.documentElement.dataset.theme") == "light"


def src(page):
    locked(page, "#editor-tools")
    with page.expect_download() as counter:
        page.locator("#download-source").click()
    return counter.value.path().read_text()


def edit(page, source):
    editor = page.locator("#source .cm-content")
    editor.press("Control+a")
    page.keyboard.insert_text(source)
    assert src(page) == source


def run(page, slug, name, *, keyboard=False, program_error=False):
    run_button = page.locator("#run")
    if keyboard:
        assert run_button.evaluate("(el) => document.activeElement === el")
        page.keyboard.press("Enter")
    else:
        run_button.click()
    start = monotonic()
    while True:
        dismiss = page.locator("#code-runner-intro-dialog[open] [data-intro-back]")
        if dismiss.count():
            dismiss.press("Enter")
        message = status(page)
        if message.startswith("Ran in GPGPU-Sim."):
            break
        if "quality audit marker" in page.locator("#run-output").text_content():
            break
        if "error" in message.lower() or "failed" in message.lower():
            break
        if monotonic() - start > 90:
            raise TimeoutError(message)
        page.wait_for_timeout(100)
    stdout = page.locator("#run-output").inner_text()
    if program_error:
        assert "quality audit marker" in stdout, (message, stdout)
    else:
        assert message == "Ran in GPGPU-Sim.", (message, stdout)
        assert stdout.startswith("out = "), stdout
    source = src(page)
    source_path = args.out / (slug + "-" + name + ".py")
    source_path.write_text(source)
    local = page.locator(".run-console").inner_text()
    ptx = page.locator("#ptx-output").text_content()
    if ptx:
        (args.out / (slug + "-" + name + ".ptx")).write_text(ptx)
    snap(page, slug + "-" + name + "-result", page.locator("#run-status"))
    note("experiment", route=slug, name=name, status=message, stdout=stdout, local_console=local,
         source=source_path.name, source_sha256=sha256(source.encode()).hexdigest(), ptx_bytes=len(ptx.encode()))
    return stdout


def task(page, value):
    menu = page.locator("#guided-task")
    if not menu.is_visible():
        locked(page, "#program-options")
    menu.select_option(value)
    assert menu.input_value() == value


def observe_task(page, slug, name):
    state = page.evaluate("""() => ({
      task:document.querySelector('#task-action').innerText,
      evidence:document.querySelector('#task-evidence')?.innerText,
      prep:document.querySelector('#program-options-title')?.innerText,
      disclosed:document.querySelector('#program-options')?.open,
      notesOpen:document.querySelector('#starter-notes')?.open,
      prediction:document.querySelector('#prediction-prompt')?.innerText,
      overflow:document.documentElement.scrollWidth - innerWidth,
      focus:document.activeElement.id,
      y:scrollY
    })""")
    snap(page, slug + "-" + name + "-task", page.locator("#task-action"))
    note("task", route=slug, name=name, **state)


def visible_text(page):
    return page.locator("main").inner_text()


def write_before_return(source, expression):
    return source.replace("    return result", "    print(" + expression + ")\n    return result", 1)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", headless=True)
    try:
        research_page = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce",
                                         color_scheme="light", service_workers="block", has_touch=True)
        research_page.on("pageerror", lambda error: forbidden_errors.append(str(error)))
        page = research_page
        first = "transfers"
        for slug in (first, "coalescing", "scan"):
            load(page, slug)
            label = page.evaluate("""() => {
              const notes = document.querySelector('#starter-notes');
              return {open:notes?.open ?? null, summary:notes?.querySelector('summary')?.innerText ?? null,
                      closedText:notes?.innerText ?? '', width:innerWidth, theme:document.documentElement.dataset.theme};
            }""")
            visible = visible_text(page)
            if label["summary"]:
                label["expandedText"] = page.locator("#starter-notes").text_content()
            note("prerequisite", route=slug, **label, selected_visible=[s for s in visible.split("\n")
                 if any(term in s.lower() for term in ("bytes", "allocation", "sector", "float32", "neighbor", "doubling"))][:100])
            observe_task(page, slug, "fresh")
        for slug in ("scan", "softmax"):
            load(page, slug)
            snippets = page.locator("main pre").evaluate_all("""els=>els.filter(el=>el.checkVisibility())
                .map(el=>({text:el.innerText, tab:el.tabIndex, width:el.clientWidth, full:el.scrollWidth,
                      overflow:getComputedStyle(el).overflowX, identifier:el.id || el.className}))""")
            note("excerpts", route=slug, entries=snippets)
        load(page, first)
        task(page, "bytes")
        page.locator("h1").evaluate("el=>{el.tabIndex=-1;el.focus()}")
        focus_order = []
        for _ in range(100):
            page.keyboard.press("Tab")
            focused = page.evaluate("""() => ({tag:document.activeElement.tagName,id:document.activeElement.id,
              label:(document.activeElement.getAttribute('aria-label') || document.activeElement.innerText || '').trim().slice(0,80),y:scrollY})""")
            focus_order.append(focused)
            if focused["label"] == "Python program source":
                page.keyboard.press("Escape")
                focused["action"] = "Escape before next Tab as instructed"
            if focused["id"] == "run":
                break
        assert focus_order[-1]["id"] == "run", focus_order
        note("keyboard", route=first, order=focus_order)
        snap(page, first + "-keyboard-run")
        output = run(page, first, "starter-keyboard", keyboard=True)
        triplet = write_before_return(src(page), "x_host.nbytes, y_host.nbytes, result.nbytes")
        edit(page, triplet)
        byte_output = run(page, first, "edited-byte-count")
        assert byte_output.splitlines()[-1] == "132 132 132"
        assert byte_output.splitlines()[0] == output.splitlines()[0]

        slug = "softmax"
        load(page, slug)
        task(page, "sums")
        observe_task(page, slug, "fresh-starter")
        starter = src(page)
        run(page, slug, "starter")
        totals = write_before_return(starter, "result.sum(axis=1)")
        edit(page, totals)
        run(page, slug, "printed-sums")
        task(page, "overflow")
        observe_task(page, slug, "overflow-prerequisite-supplied")
        unshifted = write_before_return(totals.replace("math.exp(values[row, col] - row_max)",
                                                          "math.exp(values[row, col])"),
                                         "np.isfinite(result).all()")
        edit(page, unshifted)
        answer = "Audit note: unshifted extreme probabilities can be nonfinite."
        page.locator("#prediction").fill(answer)
        run(page, slug, "unshifted")
        page.wait_for_function("""expected => Object.values(JSON.parse(localStorage.getItem('cuda-python-lab-v1')).caseAnswers.softmax).includes(expected)""",
                               arg=answer)
        page.reload(wait_until="domcontentloaded")
        page.locator("#source .cm-content").wait_for()
        assert page.locator("#prediction").input_value() == answer
        assert src(page) == unshifted
        note("saved", route=slug, name="reload", prediction=answer, same_source=True,
             status=status(page), output=page.locator("#run-output").inner_text())
        task(page, "lane")
        observe_task(page, slug, "wide-shared-kernel-before-prepare")
        locked(page, "#program-options")
        page.locator("#prepare-task").click()
        page.locator("#undo-prepare").wait_for()
        run(page, slug, "wide-prepared")
        page.locator("#undo-prepare").click()
        observe_task(page, slug, "wide-after-undo")
        task(page, "overflow")
        assert page.locator("#prediction").input_value() == answer
        note("saved", route=slug, name="case-switch", prediction=answer, status=status(page))
        marker = src(page).replace("def main():\n", "def main():\n    raise ValueError('quality audit marker')\n", 1)
        edit(page, marker)
        snap(page, slug + "-edited-stale-result", page.locator("#console-title"))
        note("stale", route=slug, status=status(page), visible_console=page.locator(".run-console").inner_text())
        run(page, slug, "intentional-error", program_error=True)

        slug = "tiled-transpose"
        load(page, slug)
        task(page, "coordinate")
        before = src(page)
        run(page, slug, "starter")
        unpadded = write_before_return(before, "result[0, 2]").replace("PADDING = 1", "PADDING = 0")
        task(page, "padding")
        observe_task(page, slug, "padding-prerequisite")
        locked(page, "#program-options")
        if page.locator("#prepare-task").is_visible():
            page.locator("#prepare-task").click()
        edit(page, unpadded)
        run(page, slug, "unpadded")
        task(page, "edges")
        observe_task(page, slug, "edges-after-unpad")
        locked(page, "#program-options")
        if page.locator("#prepare-task").is_visible():
            page.locator("#prepare-task").click()
        run(page, slug, "edges-prepared")

        slug = "fusion"
        load(page, slug)
        task(page, "store")
        store = src(page)
        store_output = run(page, slug, "temporary")
        task(page, "bypass")
        bypass = store.replace("if use_temp:", "if False:")
        assert bypass != store
        edit(page, bypass)
        bypass_output = run(page, slug, "bypass")
        assert store_output == bypass_output
        note("fusion-allocation", route=slug, same_output=True, same_allocation=any(
            'cuda.device_array' in line and line in bypass for line in store.splitlines()),
            lines=[line for line in bypass.splitlines() if 'temp' in line])
        note("summary", errors=forbidden_errors)
    except BaseException as error:
        note("driver-error", error=repr(error), errors=forbidden_errors)
        raise
    finally:
        browser.close()
        record.close()
