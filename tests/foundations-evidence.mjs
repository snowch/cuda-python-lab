// Regenerate the pilot's actual source-linked browser evidence after npm run build.
// Usage: PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node tests/foundations-evidence.mjs
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
const directory=new URL('../docs/testing/issue-178/',import.meta.url);
const screens=new URL('canonical-foundations-screens/',directory);
await mkdir(screens,{recursive:true});
const cleanup=[];
const context={after:fn=>cleanup.push(fn),diagnostic:console.log};
const base=await serveBuild(context), browser=await launchChromium(context);
const shot=async (page,selector,name)=>{
  await page.locator(selector).evaluate(e=>e.scrollIntoView({block:'start'}));
  await page.screenshot({path:new URL(name+'.jpg',screens).pathname,type:'jpeg',quality:78});
};
const pageFor=async(width,theme)=>{
  const page=await browser.newPage({viewport:{width,height:1000},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  return page;
};
const run=async page=>{
  await page.locator('#run').click();
  await page.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
  return {status:await page.locator('#run-status').innerText(),output:await page.locator('#run-output').innerText()};
};
try{
  for(const width of [390,820])for(const theme of ['light','dark']){
    const page=await pageFor(width,theme),suffix=width+'-'+theme;
    await page.goto(base+'#lesson/first-value');await page.locator('.rel-host-device').waitFor();
    await shot(page,'.rel-host-device','lesson1-host-device-'+suffix);
    await shot(page,'.rel-source','lesson1-source-'+suffix);
    await page.goto(base+'#lesson/first-launch');await page.locator('.compiler-path-figure').waitFor();
    await shot(page,'.compiler-path-figure','lesson2-paths-'+suffix);
    await page.goto(base+'#lesson/vector-add');await page.locator('.rel-thread-map').waitFor();
    await shot(page,'.rel-thread-map','lesson3-arrays-'+suffix);
    await shot(page,'.rel-placement','lesson3-physical-'+suffix);
    await page.goto(base+'#lesson/grid-stride');await page.locator('.rel-stride').waitFor();
    await shot(page,'.relationship-example','lesson4-loop-'+suffix);
    await page.close();
  }
  const page=await pageFor(820,'light');
  await page.goto(base+'#lesson/grid-stride');
  const observed=await run(page);
  assert.equal(observed.output,'out = [2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0]');
  const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['grid-stride'][3]);
  const starter=standaloneProgram(await readFile(new URL('../src/kernels/grid-stride.py',import.meta.url),'utf8'),lessons['grid-stride'].cases[3]);
  assert.equal(result.source,starter);assert.equal(result.caseId,'nine-4');
  const sourceSha256=createHash('sha256').update(result.source).digest('hex');
  const runEvidence={sourceSha256,...observed};
  const ledger=[
    {slug:'grid-stride',fixture:'nine-4',task:'pristine',...runEvidence},
    {slug:'grid-stride',fixture:'nine-4',task:'small-loop',startingSource:sourceSha256,runs:[runEvidence],reusesActualStarterRun:true}
  ];
  await writeFile(new URL('canonical-nine-runs.jsonl',directory),ledger.map(r=>JSON.stringify(r)).join('\n')+'\n');
  const extra=[{case:'correct multiplication',sourceSha256,...observed}];
  await page.goto(base+'#investigate/grid-stride');
  await page.locator('#stride-diagnose summary').click();
  for(const [selection,expected] of [['count-block','out = [1, 1, 2, 2, 2, 2, 2, 2, 2]'],['count-grid','out = [1, 1, 1, 1, 1, 1, 1, 1, 1]']]){
    await page.locator('[data-stride-prepare="'+selection+'"]').click();
    const result=await run(page);assert.equal(result.output,expected);
    extra.push({case:selection,...result});
  }
  await page.goto(base+'#lesson/first-launch');await run(page);await page.locator('#compiler-observed').waitFor();
  await shot(page,'#compiler-observed','compiler-observed-820-light');
  const compiler=await page.locator('#compiler-observed').innerText();
  await page.setViewportSize({width:390,height:1000});await page.emulateMedia({colorScheme:'dark'});
  await shot(page,'#compiler-observed','compiler-observed-390-dark');
  await page.close();
  await writeFile(new URL('canonical-observations.json',directory),JSON.stringify({runs:extra,compiler},null,2)+'\n');
}finally{await browser.close();for(const fn of cleanup)await fn();}
