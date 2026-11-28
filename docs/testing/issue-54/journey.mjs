import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serveBuild, launchChromium} from '../../../tests/browser-support.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';
import {lessons} from '../../../src/course.mjs';

const [out, axe, dist = 'dist'] = process.argv.slice(2);
await mkdir(out, {recursive:true});
const cleanup = [], evidence = [];
const t = {after: action=>cleanup.unshift(action), diagnostic:console.log};
const lesson = 'first-value';
const kernel = await readFile(new URL('../../../src/kernels/first-value.py',import.meta.url),'utf8');
const starter = standaloneProgram(kernel,lessons[lesson].cases[0]);
const written = starter.replace('out[0] = 42','out[0] = 73');
const hostPrint = written.replace('    return result','    print(out_host.tolist())\n    return result');
const transfer = hostPrint.replace('np.zeros(1, dtype=np.float32)','np.array([5], dtype=np.float32)');
const transcript = 'The two CPU arrays should contain 0 and 73 after the kernel runs.';
const hash = source=>createHash('sha256').update(source).digest('hex');
await mkdir(join(out,'programs'),{recursive:true});
for (const [name,source] of Object.entries({starter,written,hostPrint,transfer})) {
  await writeFile(join(out,'programs',name+'.py'),source);
}

try {
  const url = await serveBuild(t,{directory:pathToFileURL(resolve(dist)+'/')}), browser = await launchChromium(t);
  const sizes = [[320,740],[390,844],[768,1024],[820,1180],[900,1200],[1440,960]];
  for (const [width,height] of sizes) for (const theme of ['light','dark']) {
    const context = await browser.newContext({viewport:{width,height},colorScheme:theme,reducedMotion:'reduce',hasTouch:width<=390,isMobile:width<=390});
    const page = await context.newPage();
    const record = {width,height,theme,steps:[],runs:[]};
    const prefix = width+'-'+theme;
    const take = (name,fullPage=false)=>page.screenshot({path:join(out,prefix+'-'+name+'.jpg'),type:'jpeg',quality:80,fullPage});
    const id = name=>page.locator('#'+name);
    const editor = page.getByRole('textbox',{name:'Python program source'});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url+'#lesson/'+lesson);
    await editor.waitFor();
    await page.locator('html[data-theme="'+theme+'"]').waitFor();
    assert.equal(await id('worked-python').textContent(),starter.trimEnd());
    assert.equal(await id('worked-architecture').locator('.value, .activity, .instructions').count(),0);
    await take('page',true);
    const show = selector=>page.locator(selector).evaluate(el=>el.scrollIntoView({block:'start'}));
    await show('.worked-explanations');
    const next = page.locator('#walkthrough [data-next]');
    const prev = page.locator('#walkthrough [data-prev]');
    if (width>390) await next.focus();
    const measureDiagram = () => id('worked-architecture').evaluate(el=>{
      const svg = [...el.querySelectorAll('svg')].find(node=>node.getBoundingClientRect().width>0);
      const frame = svg.getBoundingClientRect();
      const labels = [...svg.querySelectorAll('text')].map(node=>{
        const rect=node.getBoundingClientRect();
        return {label:node.textContent, size:parseFloat(getComputedStyle(node).fontSize)*node.getScreenCTM().a,
          x:rect.left-frame.left, y:rect.top-frame.top, right:rect.right-frame.left, bottom:rect.bottom-frame.top};
      });
      const overlap = labels.flatMap((label,i)=>labels.slice(i+1).filter(next=>
        Math.min(label.right,next.right)-Math.max(label.x,next.x)>1 &&
        Math.min(label.bottom,next.bottom)-Math.max(label.y,next.y)>1
      ).map(next=>[label.label,next.label]));
      return {layout:svg.classList.toString(), width:frame.width, height:frame.height, top:frame.top+scrollY, labels, overlap};
    });
    const initialDiagram = await measureDiagram();
    for (let n=2;n<=11;n++) {
      const anchor = await page.evaluate(()=>scrollY);
      if (width<=390) await next.tap();
      else await page.keyboard.press('Enter');
      const same = await page.evaluate(()=>scrollY);
      assert.equal(same,anchor);
      const diagram = await measureDiagram();
      assert.ok(Math.abs(diagram.top-initialDiagram.top)<1);
      assert.equal(diagram.height,initialDiagram.height);
      if (width<=390) {
        assert.equal(diagram.layout,'diagram-phone');
        assert.ok(diagram.labels.every(l=>l.size>=14 && l.x>=0 && l.y>=0 && l.right<=diagram.width && l.bottom<=diagram.height));
        assert.deepEqual(diagram.overlap,[]);
      } else assert.equal(diagram.layout,'diagram-wide');
      record.steps.push({index:n,title:await id('worked-stage').textContent(),scrollBefore:anchor,scrollAfter:same,
        source:(await page.locator('.worked-line.current-line').allTextContents()).map(s=>s.trim()),
        state:await id('worked-architecture').getAttribute('aria-label'), diagram});
      if ([5,6,7,8,9,10,11].includes(n)) await take('step-'+n);
      if (width<=390 && [5,6,7,8,9,10].includes(n)) {
        const graphic = id('worked-architecture');
        await graphic.screenshot({path:join(out,prefix+'-diagram-'+n+'.jpg'),type:'jpeg',quality:90});
        await show('.worked-explanations');
      }
      if ([6,9,11].includes(n)) {
        await show('.worked-source');
        await take('code-'+n);
        await show('.worked-explanations');
      }
    }
    await prev.press('Enter');
    assert.match(await id('worked-stage').textContent(),/Retrieve/);
    await next.press('Enter');
    assert.equal(await next.getAttribute('aria-disabled'),'true');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    if (axe) {
      await page.addScriptTag({path:axe});
      const violations = await page.evaluate(async()=>{
        const a = await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
        return a.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}));
      });
      record.violations = violations;
      assert.deepEqual(violations,[]);
    }

    // Each breakpoint and theme follows the text, notes and editor in reading order.
    await show('.first-value-exercises'); await take('exercise');
    async function replace(source) {
      await editor.press('Control+a'); await page.keyboard.insertText(source);
      await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    }
    async function run(source, expected, name) {
      await id('run').click();
      if (name==='starter') {
        const intro = id('code-runner-intro-dialog');
        await intro.waitFor({state:'visible'});
        await take('runner-start');
        await intro.getByRole('button',{name:'Back to lesson'}).click();
      }
      await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
      const stdout = await id('run-output').textContent();
      assert.equal(stdout,expected);
      const run = await page.waitForFunction(({source,stdout})=>{
        const saved=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['first-value'][0];
        if (saved?.source===source && saved.output===stdout) return {caseId:saved.caseId,status:saved.status,ptx:saved.ptx};
      },{source,stdout});
      const {ptx,...observed} = await run.jsonValue();
      assert.match(ptx,/\.entry/);
      record.runs.push({name,sourceSha256:hash(source),stdout,ptxSha256:hash(ptx),...observed});
    }
    await run(starter,'out = [42.0]','starter');
    await id('prediction').fill(transcript);
    await replace(written);
    assert.match(await id('run-status').textContent(),/Previous run/);
    assert.equal(await id('first-run-interpretation').isVisible(),false);
    await run(written,'out = [73.0]','written');
    await replace(hostPrint);
    await run(hostPrint,'out = [73.0]\n[0.0]','hostPrint');
    assert.match(await id('first-run-interpretation').textContent(),/copied CPU array contains 73.*original CPU array still contains 0/);
    await show('.run-console'); await take('result');
    await page.getByRole('radio',{name:'The kernel writes to the separate device array.'}).check();
    assert.match(await id('first-check-feedback').textContent(),/^Correct/);
    await page.locator('.first-value-interpretation summary').click();
    await replace(transfer);
    await run(transfer,'out = [73.0]\n[5.0]','transfer');
    await id('complete').check();
    await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    await page.reload();
    await id('first-run-interpretation').filter({hasText:'original CPU array still contains 5'}).waitFor();
    assert.equal(await id('prediction').inputValue(),transcript);
    assert.equal(await id('complete').isChecked(),true);
    assert.equal(await id('worked-python').textContent(),starter.trimEnd());
    assert.equal(await id('expected-third-experiment').textContent(),'Expected values for the third experiment');
    await show('.run-console'); await take('reopen');

    if (width===390 || width===820) {
      await replace(transfer+'\n    broken Python!\n');
      assert.match(await id('prediction-prompt').textContent(),/your program to print/);
      await id('run').click();
      await id('run-status').filter({hasText:'Execution stopped with an error.'}).waitFor({timeout:90000});
      assert.match(await id('run-output').textContent(),/SyntaxError/);
      assert.equal(await id('first-run-interpretation').isVisible(),false);
      await show('.run-console'); await take('error');
      await page.locator('#program-options > summary').click();
      await id('guided-task').selectOption('run');
      await id('prepare-task').click();
      await id('undo-prepare').waitFor({state:'visible'});
      assert.match(await id('prediction-prompt').textContent(),/host starts at 0 and the kernel stores 42/);
      await id('undo-prepare').click();
      await id('prediction-prompt').filter({hasText:'What do you expect your program to print?'}).waitFor();
      record.retainedInvalidDraft = true;
      assert.equal(await id('prediction').inputValue(),transcript);
    }
    assert.deepEqual(errors,[]);
    evidence.push(record);
    console.log(prefix,record.runs.map(r=>r.stdout.replaceAll('\n',' / ')).join(' | '));
    await context.close();
  }
} finally {
  await writeFile(join(out,'journey.json'),JSON.stringify(evidence,null,2)+'\n');
  for (const action of cleanup) await action();
}
