import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {freshRun} from './compact-experiment-support.mjs';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {designDefault,designInvestigationDefault,designSlugs as slugs} from '../src/design-review.mjs';
const route=(url,slug,extra=false)=>url+'#'+(extra?'investigate/':'lesson/')+slug;
const shots=process.env.DESIGN_SCREENSHOTS;
const code=async(s,f)=>standaloneProgram(await readFile(new URL('../src/kernels/'+s+'.py',import.meta.url),'utf8'),f);
const insert=(s,line,before)=>s.replace(before,'    '+line+'\n'+before);
test('ten fixed pages fit the responsive matrix and use local Python tasks', {timeout:180000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t);if(shots)await mkdir(shots,{recursive:true});
 for(const [width,height] of [[320,568],[390,844],[820,1180],[1440,900],[844,390]])for(const theme of ['light','dark']){
  const p=await browser.newPage({viewport:{width,height},colorScheme:theme,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  for(const slug of slugs)for(const extra of [false,true]){
   await p.goto(route(url,slug,extra));await p.getByRole('textbox',{name:'Python program source'}).waitFor();
   const w=p.locator('.design-worked');assert.equal(await w.count(),1);
   assert.equal(await w.locator('button,select,input,summary').count(),0);
   assert.equal(await p.locator('#case').isVisible(),false);assert.equal(await p.locator('#program-options').isVisible(),false);
   assert.equal(await p.locator('#memory-case').isVisible(),false);assert.equal(await p.locator('#continue-to-prediction').count(),0);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,slug+' '+width);
   assert.equal(await p.locator('.memory-exercises li').count(),2);
   assert.ok(await p.locator('#prediction').evaluate(e=>e.closest('.workbench-card')===document.querySelector('#run').closest('.workbench-card')));
   assert.equal(await p.locator('.lesson-completion').isVisible(),!extra);
   const snippets=await w.locator('.rel-source-pair').evaluateAll(es=>es.map(e=>({code:e.querySelector('pre').getBoundingClientRect().bottom,note:e.querySelector('dd').getBoundingClientRect().top})));
   assert.ok(snippets.every(g=>g.note>=g.code&&g.note-g.code<26),slug);
   const overflow=await w.locator('.des-row>span,.des-flow>div,.des-tile-pair>div,.des-compare>div,.des-numberline>div,.des-table td,.des-table th').evaluateAll(es=>es.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.innerText));
   assert.deepEqual(overflow,[],slug+' '+width);
   if(slug==='gather'&&!extra)assert.deepEqual(await w.locator('.des-active').allTextContents(),['1','8','108']);
   if(slug==='precision'&&!extra)assert.deepEqual(await w.locator('.des-case .des-compare strong').allTextContents(),['0','1','1','1']);
   if(slug==='sync-debug')assert.deepEqual(await w.locator('.des-active').allTextContents(),extra?['7','7']:['-1','-1']);
   if(slug==='fusion')assert.deepEqual(await w.locator('.des-table td').allTextContents(),extra?['39','26','26','13']:['24','16','16','8']);
   if(extra)assert.equal(await p.locator('.memory-investigation-return a').getAttribute('href'),'#lesson/'+slug);
   else assert.equal(await p.locator('.lesson-resources a[href="#investigate/'+slug+'"]').count(),1);
   if(shots){const prefix=shots+'/'+width+'-'+theme+'-'+slug+(extra?'-lab':'');await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:prefix+'-viewport.png'});await w.screenshot({path:prefix+'-worked.png'});if([390,820].includes(width))await p.locator('main article').screenshot({path:prefix+'-full.png'});}
  }assert.deepEqual(errors,[]);await p.close();
 }
});
test('all ten real programs and direct edits preserve exact source, outputs and exports',{timeout:240000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t);
 for(const slug of slugs)for(const extra of [false,true]){
  const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await p.goto(route(url,slug,extra));
  const index=(extra?designInvestigationDefault:designDefault)[slug],f=lessons[slug].cases[index],base=await code(slug,f),id=n=>p.locator('#'+n),editor=p.getByRole('textbox',{name:'Python program source'});
  await editor.waitFor();assert.equal(await id('case').inputValue(),String(index));
  const html=await p.locator('.design-worked').innerHTML();
  async function edit(py){await editor.press('Control+a');await p.keyboard.insertText(py);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();assert.equal(await id('memory-observed').isVisible(),false);assert.equal(await p.locator('.design-worked').innerHTML(),html);}
  async function run(py,expected){const {visibleOutput}=await freshRun(p,slug,index,f,py);assert.deepEqual(JSON.parse(visibleOutput.split(' = ')[1]),expected);assert.match(await id('memory-observed').innerText(),/match/);t.diagnostic(slug+(extra?' investigation':' main')+' '+visibleOutput);}
  await run(base,f.expected);let changed,expected=[...f.expected];
  if(slug==='gather'){
    changed=insert(base,extra?'indices_host[:] = np.arange(8) * 8':'indices_host[1] = 3','    indices = cuda.to_device(indices_host)');
    if(extra)expected=Array.from({length:8},(_,i)=>100+i*8);else expected[1]=103;
    await edit(changed);await run(changed,expected);
    if(extra){changed=changed.replace('values[indices[i]]','values[i]');await edit(changed);await run(changed,Array.from({length:8},(_,i)=>100+i));}
  }else if(slug==='stencil'){
    changed=extra?base.replace('tile[0] = values[i - 1] if i > 0 else 0.0','tile[0] = 0.0'):base.replace('kernel[2, 8](values, out, 16, 1)','kernel[2, 8](values, out, 16, 0)');
    if(extra)expected[8]-=8;await edit(changed);await run(changed,expected);
  }else if(slug==='precision'){
    changed=base.replace('float32(a[i] + b[i])','float32(a[i] + c[i])').replace('float32(first + c[i])','float32(first + b[i])');await edit(changed);await run(changed,[1,1]);
  }else if(slug==='sync-debug'){
    changed=base.replace('else -1','else -9');if(!extra)expected[6]=-9;await edit(changed);await run(changed,expected);
  }else{
    changed=base.replace(/(kernel\[[^\n]+, )[01]\)/,(_,a)=>a+(1-f.scalars.use_temp)+')');await edit(changed);await run(changed,expected);
  }
  if(shots)await p.locator('.run-console').screenshot({path:shots+'/'+slug+(extra?'-lab':'')+'-result.png'});
  const [file]=await Promise.all([p.waitForEvent('download'),id('download-notebook').click()]);const book=JSON.parse(await readFile(await file.path(),'utf8'));
  assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source.split('\n').slice(1).join('\n'),changed);
  assert.ok(book.cells.some(c=>c.metadata.cuda_lab?.task==='starter'&&c.source.endsWith(base)));
  if(shots)await writeFile(shots+'/'+slug+(extra?'-lab':'')+'.ipynb',JSON.stringify(book));
  if(slug==='stencil'&&extra){await edit(base);await run(base,f.expected);}
  assert.deepEqual(errors,[]);await p.close();
 }
});
test('nondefault saved stencil work survives reopening the worked-example case',{timeout:60000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t),p=await browser.newPage();await p.goto(route(url,'stencil',true));
 const editor=p.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
 await p.locator('#editor-tools > summary').click();await p.locator('#parallel-saved-cases [data-case="0"]').click();
 await editor.press('Control+a');await p.keyboard.insertText('# saved direct program\n'+await code('stencil',lessons.stencil.cases[0]));
 await p.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();await p.locator('#prediction').fill('Direct case notes');await p.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
 await p.goto(route(url,'stencil'));await p.locator('#memory-case').waitFor();await p.locator('#memory-starter').click();assert.equal(await p.locator('#case').inputValue(),'1');
 await p.locator('#editor-tools > summary').click();await p.locator('#parallel-saved-cases [data-case="0"]').click();assert.match(await editor.innerText(),/saved direct program/);assert.equal(await p.locator('#prediction').inputValue(),'Direct case notes');
});
