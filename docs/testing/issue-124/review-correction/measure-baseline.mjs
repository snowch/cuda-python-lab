// Run against the archived pre-correction build, no actual GPU runs.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {serveBuild,launchChromium} from '../../../../tests/browser-support.mjs';
import {measureCompactFlow,compactTasks} from '../../../../tests/compact-experiment-support.mjs';
const root=dirname(fileURLToPath(import.meta.url)),cleanup=[];
const t={after:f=>cleanup.unshift(f),diagnostic:console.log};
const release=JSON.parse(await readFile(new URL('../../../../dist/release.json',import.meta.url),'utf8'));
assert.equal(release.id,'11705c651d840034ff1b90fcd6a69bdb77061701bc5fd330a5b7f079b625e435');
const url=await serveBuild(t),browser=await launchChromium(t),records=[];
try{
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
  for(const [slug,task] of Object.entries(compactTasks)){
    await page.goto(url+'#lesson/'+slug);
    await page.locator('#source .cm-content').waitFor();
    records.push({slug,width,theme,state:'initial',...await measureCompactFlow(page)});
    await page.locator('#program-options summary').click();
    await page.locator('#guided-task').selectOption(task);
    await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
    records.push({slug,width,theme,state:'selected-task-open',...await measureCompactFlow(page)});
    await page.locator('#program-options summary').click();
    records.push({slug,width,theme,state:'selected-task-closed',...await measureCompactFlow(page)});
  }
  await page.close();
 }
 await writeFile(join(root,'baseline-geometry.json'),JSON.stringify({release:release.id,browser:browser.version(),records},null,2)+'\n');
}finally{for(const f of cleanup)await f();}
