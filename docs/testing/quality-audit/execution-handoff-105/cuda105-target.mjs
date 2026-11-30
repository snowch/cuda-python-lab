import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {launchChromium} from '/workspace/cuda105-detached/tests/browser-support.mjs';
const out='/tmp/cuda105-target',url='http://127.0.0.1:8105/',clean=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
await mkdir(out,{recursive:true});const browser=await launchChromium(t);const records=[];
const release=JSON.parse(await readFile('/workspace/cuda105-detached/dist/release.json','utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex');
try{
 for(const [width,theme] of [[390,'light'],[820,'dark']]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:1180},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
  const get=id=>page.locator('#'+id),editor=page.getByRole('textbox',{name:'Python program source'}),prefix=width+'-'+theme,errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  async function shot(name,locator){await locator.evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:join(out,prefix+'-'+name+'.jpg'),type:'jpeg',quality:82});}
  async function download(id){const [d]=await Promise.all([page.waitForEvent('download'),get(id).click()]);return readFile(await d.path(),'utf8');}
  async function source(){await get('editor-tools').evaluate(el=>el.open=true);let s=await download('download-source');await get('editor-tools').evaluate(el=>el.open=false);return s;}
  async function edit(s){await editor.press('Control+a');await page.keyboard.insertText(s);}
  async function fresh(slug,ready){await page.goto(url+'#lesson/'+slug);await get(ready).waitFor();const observation=await page.evaluate(()=>{const sels=['#task-action','#prediction-prompt','#prediction','#source','#run','#console-title','#program-options','#map-inputs','#stride-proposal','#sync-debug-model'];return {text:document.querySelector('main').innerText,geometry:sels.flatMap(selector=>[...document.querySelectorAll(selector)].map(e=>({selector,visible:e.getClientRects().length>0&&!e.closest('[hidden],details:not([open])'),ancestors:[...document.querySelectorAll('details:not([open])')].filter(d=>d.contains(e)).map(d=>d.id),top:e.getBoundingClientRect().top+scrollY}))),root:document.documentElement.scrollWidth,width:innerWidth,theme:document.documentElement.dataset.theme};});records.push({prefix,slug,state:'fresh',observation});await shot(slug+'-fresh',get(ready));}
  async function run(slug,name,expected){
   const exact=await source(),index=Number(await get('case').inputValue()),old=await page.evaluate(({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1'))?.results?.[slug]?.[index]?.runId,{slug,index});
   await get('run').click();await get('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
   await page.waitForFunction(({slug,index,old,exact})=>{const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1'))?.results?.[slug]?.[index];return r?.source===exact&&r.runId!==old},{slug,index,old,exact});
   const result=await page.evaluate(({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results[slug][index],{slug,index});const array=JSON.parse(result.output.split(' = ')[1]);assert.deepEqual(array,expected);records.push({prefix,slug,name,sourceSha256:hash(exact),result,prompt:await get('prediction-prompt').innerText()});await shot(slug+'-'+name,get('console-title'));return result;
  }
  async function select(locator,name){await locator.scrollIntoViewIfNeeded();const before=await page.evaluate(()=>scrollY);await locator.tap();const after=await page.evaluate(()=>scrollY);await locator.press('Enter');const info=await locator.evaluate(el=>({focus:el===document.activeElement,height:el.getBoundingClientRect().height,pressed:el.getAttribute('aria-pressed')}));records.push({prefix,name,before,after,info});}
  await fresh('first-value','worked-python');for(let i=0;i<10;i++)await get('walkthrough').locator('[data-next]').press('Enter');
  await shot('first-value-step',get('worked-python'));const first=await source();await edit(first.replace('out[0] = 42','out[0] = 73'));await run('first-value','73',[73]);
  await fresh('vector-add','map-foundations');await run('vector-add','2x2',[11,22,33]);for(const [label,expected] of [['1 × 4',[11,22,33]],['1 × 2',[11,22,0]]]){await get('map-small-launch').getByRole('button',{name:label,exact:true}).tap();await get('map-apply').click();await get('run-status').filter({hasText:'Previous run'}).waitFor();await run('vector-add',label.replaceAll(' ','').replace('×','x'),expected);}
  await get('map-undo').click();await get('undo-prepare').click();await get('inspector-launch').filter({hasText:'kernel[1, 4]'}).waitFor();records.push({prefix,slug:'vector-add',undoSource:await source(),status:await get('run-status').innerText()});
  await fresh('grid-stride','stride-body');await get('stride-width').selectOption('4');await get('stride-rule').selectOption('block');await get('stride-apply').click();await get('prediction-prompt').filter({hasText:'stride 4'}).waitFor();
  const cell=()=>page.getByRole('button',{name:'7 ×2 · Index 7, 2 modeled visits',exact:true});await select(cell(),'grid-stride-owner7');await run('grid-stride','multiply-block',Array.from({length:35},(_,i)=>2*(i+1)));
  await get('stride-kind').selectOption('count');await get('stride-apply').click();await get('prediction-prompt').filter({hasText:'visit counter'}).waitFor();await select(cell(),'grid-stride-count7');
  const count=await run('grid-stride','count-block',Array.from({length:35},(_,i)=>i<4?1:2));assert.equal(JSON.parse(count.output.split(' = ')[1])[7],2);
  const book=JSON.parse(await download('download-notebook')),exported=book.cells.find(c=>c.metadata.cuda_lab?.task==='exported');await writeFile(join(out,prefix+'-grid-stride-count.ipynb'),JSON.stringify(book,null,2)+'\n');assert.equal(exported.source.split('\n').slice(1).join('\n'),count.source);
  records.push({prefix,slug:'grid-stride',name:'notebook-T04',caseId:count.caseId,sourceSha256:hash(count.source),browserPrompt:await get('prediction-prompt').innerText(),notebookFirstMarkdown:book.cells[0].source,exportedCell:exported.source,console:count.output,owner7:await get('stride-owners').innerText(),observation:await get('stride-observed').innerText()});
  await shot('grid-stride-prediction',get('prediction-prompt'));
  await fresh('sync-debug','sync-debug-model');await get('case').selectOption('1');await get('sync-debug-identity').filter({hasText:'8 outputs'}).waitFor();await run('sync-debug','full',[1,2,3,0,5,6,7,4]);await get('case').selectOption('0');await get('sync-debug-identity').filter({hasText:'7 outputs'}).waitFor();await run('sync-debug','partial',[1,2,3,0,5,6,-1]);const partial=await source();await edit(partial.replace('else -1','else -9'));await get('sync-debug-identity').filter({hasText:'Fallback changed'}).waitFor();await run('sync-debug','fallback',[1,2,3,0,5,6,-9]);const syncBook=await download('download-notebook');await writeFile(join(out,prefix+'-sync-debug.ipynb'),syncBook);
  assert.deepEqual(errors,[]);await page.close();console.log(prefix,'captured all four targeted journeys');
 }
}finally{await writeFile(join(out,'observations.json'),JSON.stringify({commit:release.commit,release:release.id,records},null,2)+'\n');for(const f of clean)await f();}
