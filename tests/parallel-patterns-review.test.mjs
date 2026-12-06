import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
const slugs=['reduction','histogram','scan'];
const route=(url,slug,investigation=false)=>url+'#'+(investigation?'investigate/':'lesson/')+slug;
const code=async(slug,i)=>standaloneProgram(await readFile(new URL('../src/kernels/'+slug+'.py',import.meta.url),'utf8'),lessons[slug].cases[i]);
const shots=process.env.PARALLEL_SCREENSHOTS;
test('parallel patterns chapter has fixed worked examples and local Python tasks on all routes', {timeout:180000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t);
 if(shots)await mkdir(shots,{recursive:true});
 for(const [width,height] of [[320,568],[390,844],[820,1180],[1440,900],[844,390]])for(const theme of ['light','dark']){
  const p=await browser.newPage({viewport:{width,height},colorScheme:theme,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  for(const slug of slugs)for(const investigation of [false,true]){
   await p.goto(route(url,slug,investigation));await p.getByRole('textbox',{name:'Python program source'}).waitFor();
   const worked=p.locator('.parallel-worked');
   assert.equal(await worked.count(),1);assert.equal(await worked.locator('button,select,input,summary').count(),0);
   assert.equal(await p.locator('#case').isVisible(),false);assert.equal(await p.locator('#program-options').isVisible(),false);
   assert.equal(await p.locator('#memory-case').isVisible(),false);assert.equal(await p.locator('#continue-to-prediction').count(),0);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,slug);
   assert.equal(await p.locator('.memory-exercises li').count(),2);
   assert.ok(await p.locator('#prediction').evaluate(e=>e.closest('.workbench-card')===document.querySelector('#run').closest('.workbench-card')));
   assert.equal(await p.locator('.lesson-completion').isVisible(),!investigation);
   const snippets=await worked.locator('.rel-source-pair').evaluateAll(es=>es.map(e=>({code:e.querySelector('pre').getBoundingClientRect().bottom,note:e.querySelector('dd').getBoundingClientRect().top})));
   assert.ok(snippets.every(g=>g.note>=g.code&&g.note-g.code<26),slug);
   assert.deepEqual(await worked.locator('.pp-pairs > div,.pp-routing > div,.pp-row > span,.pp-compare > div').evaluateAll(es=>es.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.innerText)),[],slug+' '+width);
   if(investigation)assert.equal(await p.locator('.memory-investigation-return a').getAttribute('href'),'#lesson/'+slug);
   else assert.equal(await p.locator('.lesson-resources a[href="#investigate/'+slug+'"]').count(),1);
   if(slug==='reduction'){
      const sums=await worked.locator('.pp-pairs strong').allTextContents();
      assert.deepEqual(sums,investigation?['17','18','19','0','36','18','54']:['6','8','10','12','16','20','36']);
   }
   if(slug==='scan'&&!investigation)assert.deepEqual(await worked.locator('.pp-row').last().locator('span').allTextContents(),['0','—','1','2','—','—','3','—']);
   if(slug==='histogram'){
      const arrows=await worked.locator('.pp-down').evaluateAll(es=>es.map(e=>{const a=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect();return a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom;}));
      assert.equal(arrows.length,4);assert.ok(arrows.every(Boolean));
      if(investigation)assert.equal(await worked.locator('.pp-shared-counter').count(),1);
   }
   if(shots){const prefix=shots+'/'+width+'-'+theme+'-'+slug+(investigation?'-lab':'');
    await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:prefix+'-viewport.png'});
    await worked.screenshot({path:prefix+'-worked.png'});
    if([390,820].includes(width))await p.locator('main article').screenshot({path:prefix+'-full.png'});
   }
  }
  assert.deepEqual(errors,[]);await p.close();
 }
});
const add=(s,before,line)=>s.replace(before,'    '+line+'\n'+before);
test('the actual starter and suggested direct edits run and export exact Python on all six routes',{timeout:180000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t);
 for(const slug of slugs)for(const investigation of [false,true]){
  const p=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await p.goto(route(url,slug,investigation));
  const editor=p.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
  const index=investigation?1:0,f=lessons[slug].cases[index],base=await code(slug,index);
  const id=n=>p.locator('#'+n);
  const run=async()=>{await id('run').click();await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});return id('run-output').innerText();};
  assert.equal(await id('case').inputValue(),String(index));
  const result=await run();
  assert.deepEqual(JSON.parse(result.split(' = ')[1]),f.expected);
  assert.ok(await id('memory-observed').isVisible());
  const diagram=await p.locator('.parallel-worked').innerHTML();
  let edited,expected=[...f.expected],extra;
  if(slug==='reduction'){edited=investigation?base.replace('kernel[3, 8](values, out, 19)','kernel[3, 8](values, out, 18)'):add(base,'    return result','print(result.sum())');if(investigation)expected[2]-=19;else extra='136.0';}
  if(slug==='histogram'){edited=investigation?base.replace('cuda.atomic.add(counts, tokens[i], 1)','counts[tokens[i]] += 1'):add(base,'    tokens = cuda.to_device(tokens_host)','tokens_host.fill(2)');if(!investigation)expected=[0,0,32,0];}
  if(slug==='scan'){edited=investigation?add(base,'    values = cuda.to_device(values_host)','values_host[0] += 1'):add(base,'    return result','print(result[values_host == 1] - 1)');if(investigation)expected=expected.map(x=>x+1);else extra='[0 1 2 3]';}
  await editor.press('Control+a');await p.keyboard.insertText(edited);
  await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  assert.equal(await id('memory-observed').isVisible(),false);
  assert.equal(await p.locator('.parallel-worked').innerHTML(),diagram);
  const out=await run();const [first,second]=out.split('\n');const actual=JSON.parse(first.split(' = ')[1]);
  if(slug==='histogram'&&investigation){assert.ok(actual[2]>=1&&actual[2]<=32);assert.match(await id('memory-observed').innerText(),/not all possible orderings/);}
  else {assert.deepEqual(actual,expected);if(extra)assert.equal(second,extra);assert.match(await id('memory-observed').innerText(),/match/);}
  if(shots)await p.locator('.run-console').screenshot({path:shots+'/'+slug+(investigation?'-lab':'')+'-result.png'});
  if(slug==='histogram'&&investigation){
      const again=JSON.parse((await run()).split(' = ')[1]);assert.ok(again[2]>=1&&again[2]<=32);
      await editor.press('Control+a');await p.keyboard.insertText(base);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
      assert.deepEqual(JSON.parse((await run()).split(' = ')[1]),f.expected);
      // Preserve exact edited-source notebook check independently of restored state.
      await editor.press('Control+a');await p.keyboard.insertText(edited);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  }
  const [file]=await Promise.all([p.waitForEvent('download'),id('download-notebook').click()]);
  const book=JSON.parse(await readFile(await file.path(),'utf8'));
  assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source.split('\n').slice(1).join('\n'),edited);
  assert.ok(book.cells.some(c=>c.metadata.cuda_lab?.task==='starter'&&c.source.endsWith(base)));
  if(shots)await (await import('node:fs/promises')).writeFile(shots+'/'+slug+(investigation?'-lab':'')+'.ipynb',JSON.stringify(book));
  assert.deepEqual(errors,[]);t.diagnostic(slug+(investigation?' investigation':' main')+' '+out);await p.close();
 }
});
test('earlier case work survives changing to the fixed example and returning',{timeout:60000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t),p=await browser.newPage();
 await p.goto(route(url,'reduction',true));
 const editor=p.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
 await p.locator('#editor-tools > summary').click();await p.locator('#parallel-saved-cases [data-case="2"]').click();
 await editor.press('Control+a');await p.keyboard.insertText('# saved wider experiment\n'+await code('reduction',2));
 await p.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
 await p.locator('#prediction').fill('Keep this prediction');await p.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
 await p.goto(route(url,'reduction'));await p.locator('#memory-case').waitFor();
 await p.locator('#memory-starter').click();assert.equal(await p.locator('#case').inputValue(),'0');
 await p.locator('#editor-tools > summary').click();await p.locator('#parallel-saved-cases [data-case="2"]').click();
 assert.match(await editor.innerText(),/saved wider experiment/);assert.equal(await p.locator('#prediction').inputValue(),'Keep this prediction');
});
