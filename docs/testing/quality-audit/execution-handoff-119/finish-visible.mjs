import {chromium} from '/workspace/cuda119-a/node_modules/playwright-core/index.mjs';
import {lessons} from '/workspace/cuda119-a/src/course.mjs';
import {standaloneProgram} from '/workspace/cuda119-a/src/host-program.mjs';
import {variant} from '/workspace/cuda119-a/src/guided-experiments.mjs';
import {appendFile,readFile} from 'node:fs/promises';import {join} from 'node:path';import assert from 'node:assert/strict';
const root=process.argv[2],out=join(root,'targeted'),base='http://127.0.0.1:38719/';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
try{
 for(const [width,theme] of [[390,'light'],[820,'dark']]){
  const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
  for(const [slug,selector,reveal] of [['tiled-transpose','#tile-input button','#tile-owner-check'],['matmul','#mat-outputs button',null]]){
   await page.goto(base+'#lesson/'+slug);await page.locator('#run').waitFor();
   if(reveal)await page.locator(reveal+' summary').click();
   const target=page.locator(selector).nth(1);await target.scrollIntoViewIfNeeded();const box=await target.boundingBox(),before=await page.evaluate(()=>scrollY);await target.tap();const after=await page.evaluate(()=>scrollY);
   const state=await target.evaluate(e=>({label:e.getAttribute('aria-label')||e.innerText,pressed:e.getAttribute('aria-pressed')}));await target.focus();await target.press('ArrowRight');
   await appendFile(join(out,'visible-interaction.jsonl'),JSON.stringify({width,theme,slug,box,before,after,state,focus:await page.evaluate(()=>({label:document.activeElement?.getAttribute('aria-label'),scrollY}))})+'\n');
   await page.screenshot({path:join(out,width+'-'+theme+'-'+slug+'-touch.jpg'),type:'jpeg',quality:79});
  }
  if(width===390){
   await page.goto(base+'#lesson/fusion');const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
   const f=lessons.fusion.cases[0],source=variant(standaloneProgram(await readFile('/workspace/cuda119-a/src/kernels/fusion.py','utf8'),f),['bypass']);
   await editor.press('Control+a');await page.keyboard.insertText(source);
   await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
   const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#download-notebook').click()]);await d.saveAs(join(out,'390-light-fusion-bypass-export-only.ipynb'));
   const book=JSON.parse(await readFile(join(out,'390-light-fusion-bypass-export-only.ipynb'),'utf8'));assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source.split('\n').slice(1).join('\n'),source);
   await appendFile(join(out,'fusion-export.jsonl'),JSON.stringify({source,notebookIntro:book.cells[0].source,notebookExport:book.cells.find(c=>c.source.startsWith('## Your exported program'))?.source,executed:false})+'\n');
  }
  await page.close();
 }
}finally{await browser.close();}
