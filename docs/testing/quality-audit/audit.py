"""Standalone audit; use a locally served, pinned course build, never a learner profile."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

# Deliberately report observations, not automatically assert pedagogical intent.
OBSERVE = r"""() => {
  const root = document.documentElement;
  const closedBy = e => [...document.querySelectorAll('details:not([open])')].filter(d =>
    d.contains(e) && d !== e && !d.querySelector(':scope > summary')?.contains(e));
  const visible = e => e.getClientRects().length > 0 && !closedBy(e).length &&
    getComputedStyle(e).visibility === 'visible';
  const key = e => e.id ? '#' + e.id : e.tagName.toLowerCase() +
    (e.classList.length ? '.' + [...e.classList].join('.') : '');
  const short = e => (e.innerText || e.textContent || '').trim().slice(0, 140);
  const nodes = ['#task-action','#task-evidence','#guided-task','#prediction-prompt',
    '#prediction','#source','#run','#console-title','#run-output','.lesson-explanation',
    '#prepare-task','#undo-prepare','#starter-notes','#program-options'];
  const geometry = nodes.flatMap(selector => [...document.querySelectorAll(selector)].map(e => {
    const r = e.getBoundingClientRect();
    const closed = closedBy(e);
    return {selector, visible: visible(e), hidden: e.hidden, disabled: Boolean(e.disabled),
      closed: closed.map(key), top: Math.round(r.top + scrollY), height: Math.round(r.height), text: short(e)};
  }));
  const clipping = [...document.querySelectorAll('main pre,main code,main button,main summary,main svg,main .concept-diagram')]
    .filter(visible).flatMap(e => {
      if (e.clientWidth <= 0 || e.scrollWidth <= e.clientWidth + 2) return [];
      const overflow = getComputedStyle(e).overflowX;
      return [{element: key(e), text: short(e), excess: e.scrollWidth - e.clientWidth,
        overflow, kind: ['auto','scroll'].includes(overflow) ? 'local-scroll' :
          ['hidden','clip'].includes(overflow) ? 'clipped' : 'overflow-review'}];
    });
  return {theme:root.dataset.theme, width:innerWidth, pageOverflow: Math.max(0,root.scrollWidth-innerWidth),
    geometry, clipping, scrollY:Math.round(scrollY), focus:key(document.activeElement),
    reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches};
}"""

SLUGS = 'transfers coalescing divergence reduction histogram scan tiled-transpose matmul softmax gather stencil precision sync-debug fusion'.split()


def fixture(browser):
    page = browser.new_page(viewport={'width': 320, 'height': 740})
    try:
        page.set_content('''<main><details><summary>Optional</summary><p id="task-action">Required text</p></details>
          <pre style="width:100px;overflow-x:auto">012345678901234567890123456789</pre>
          <button style="width:100px;white-space:nowrap;overflow:hidden">Long label that cannot fit</button>
          <div style="width:500px">Wide</div></main>''')
        bad = page.evaluate(OBSERVE)
        assert bad['pageOverflow'] > 0, bad
        assert bad['geometry'][0]['closed'] and not bad['geometry'][0]['visible'], bad
        assert any(x['kind']=='clipped' for x in bad['clipping']), bad
        assert any(x['kind']=='local-scroll' for x in bad['clipping']), bad
        page.set_content('''<main><p id="task-action">Required text</p>
          <details><summary>Optional</summary><p>Extra notes</p></details>
          <pre style="width:100px;overflow-x:auto">012345678901234567890123456789</pre>
          <button>Run</button></main>''')
        good = page.evaluate(OBSERVE)
        assert good['pageOverflow'] == 0, good
        assert good['geometry'][0]['visible'] and not good['geometry'][0]['closed'], good
        assert not any(x['kind']=='clipped' for x in good['clipping']), good
        assert any(x['kind']=='local-scroll' for x in good['clipping']), good
        print(json.dumps({'fixture':'passed','browser':browser.version,'negative':bad,'positive':good}, indent=2))
    finally:
        page.close()


def audit(browser, args):
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=False)
    with (out/'observations.jsonl').open('x', encoding='utf-8') as log:
        for slug in args.slugs:
            for width in args.widths:
                for theme in ('light','dark'):
                    context = browser.new_context(viewport={'width':width,'height':900},
                        color_scheme=theme, reduced_motion='reduce', service_workers='block')
                    page = context.new_page()
                    key = f'{slug}-{width}-{theme}'
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    record = {'source_sha':args.sha,'browser':browser.version,'route':slug,'requested_theme':theme,'width':width,'errors':errors}
                    try:
                        page.goto(args.url.split('#')[0]+'#lesson/'+slug, wait_until='domcontentloaded',timeout=30000)
                        page.locator('#source .cm-content').wait_for(timeout=30000)
                        page.locator('#task-action').wait_for(state='attached',timeout=30000)
                        page.evaluate('async () => { await document.fonts.ready; }')
                        record['initial'] = page.evaluate(OBSERVE)
                        if record['initial']['theme'] != theme:
                            raise RuntimeError('Requested theme was not confirmed by the DOM')
                        page.screenshot(path=str(out/(key+'-initial.png')),full_page=True,animations='disabled')
                        run = page.locator('#run')
                        run.focus()
                        record['run_focus'] = page.evaluate(OBSERVE)
                        page.screenshot(path=str(out/(key+'-run-focus.png')),animations='disabled')
                        page.keyboard.press('Tab')
                        record['next_tab'] = page.evaluate(OBSERVE)
                        if args.run:
                            run.click()
                            page.locator('#run-output').wait_for(state='visible',timeout=180000)
                            record['result'] = page.evaluate(OBSERVE)
                            record['stdout'] = page.locator('#run-output').inner_text()
                            record['run_status'] = page.locator('#run-status').inner_text()
                            page.screenshot(path=str(out/(key+'-result.png')),full_page=True,animations='disabled')
                    except Exception as exc:
                        record['error'] = str(exc)
                        try:
                            page.screenshot(path=str(out/(key+'-error.png')),full_page=True,animations='disabled')
                        except Exception as capture_error:
                            record['capture_error'] = str(capture_error)
                    finally:
                        context.close()
                        log.write(json.dumps(record,ensure_ascii=False)+'\n')
                        log.flush()
                        print(key, 'ERROR' if record.get('error') or errors else 'captured',flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--fixture',action='store_true')
    p.add_argument('--url')
    p.add_argument('--sha',help='Full source SHA of served build, verified by operator')
    p.add_argument('--out')
    p.add_argument('--chromium',help='Optional executable path')
    p.add_argument('--slugs',nargs='+',default=SLUGS,choices=SLUGS)
    p.add_argument('--widths',nargs='+',type=int,default=[320,390,820,1440])
    p.add_argument('--run',action='store_true',help='Run genuine starter program in each fresh context')
    args = p.parse_args()
    if not args.fixture and not (args.url and args.sha and args.out and len(args.sha)==40 and all(c in '0123456789abcdef' for c in args.sha)):
        p.error('provide --url, --sha (40 lowercase hex characters), --out, or --fixture')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium,headless=True)
        try:
            if args.fixture:
                fixture(browser)
            else:
                audit(browser,args)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
