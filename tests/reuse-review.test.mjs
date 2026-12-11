import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {launchChromium,serveBuild} from './browser-support.mjs';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {freshRun} from './compact-experiment-support.mjs';
const slugs=['tiled-transpose','matmul','softmax'];
const route=(url,s,extra=false)=>url+'#'+(extra?'investigate/':'lesson/')+s;
const screenshots=process.env.REUSE_SCREENSHOTS;
const add=(s,line,before='    return result')=>s.replace(before,'    '+line+'\n'+before);
const code=async(s,f)=>standaloneProgram(await readFile(new URL('../src/kernels/'+s+'.py',import.meta.url),'utf8'),f);
const approx=(actual,expected)=>{assert.equal(actual.length,expected.length);assert.ok(actual.every((v,i)=>Math.abs(v-expected[i])<=1e-5*Math.max(1,Math.abs(expected[i]))));};
test('six fixed worked examples fit each viewport with local experiments and no model controls',{timeout:180000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t);if(screenshots)await mkdir(screenshots,{recursive:true});
 for(const [width,height] of [[320,568],[390,844],[820,1180],[1440,900],[844,390]])for(const theme of ['light','dark']){
  const p=await browser.newPage({viewport:{width,height},colorScheme:theme,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  for(const s of slugs)for(const extra of [false,true]){
   await p.goto(route(url,s,extra));await p.getByRole('textbox',{name:'Python program source'}).waitFor();
   const w=p.locator('.reuse-worked');assert.equal(await w.count(),1);
   assert.equal(await w.locator('button,select,input,summary').count(),0);
   assert.equal(await p.locator('#case').isVisible(),false);assert.equal(await p.locator('#program-options').isVisible(),false);
   assert.equal(await p.locator('#memory-case').isVisible(),false);assert.equal(await p.locator('#continue-to-prediction').count(),0);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,s);
   assert.equal(await p.locator('.memory-exercises li').count(),2);
   assert.ok(await p.locator('#prediction').evaluate(e=>e.closest('.workbench-card')===document.querySelector('#run').closest('.workbench-card')));
   assert.equal(await p.locator('.lesson-completion').isVisible(),!extra);
   const snippets=await w.locator('.rel-source-pair').evaluateAll(es=>es.map(e=>({code:e.querySelector('pre').getBoundingClientRect().bottom,note:e.querySelector('dd').getBoundingClientRect().top})));
   assert.ok(snippets.every(g=>g.note>=g.code&&g.note-g.code<26),s);
   const overflow=await w.locator('.rr-matrices > div,.rr-matrix > span,.rr-row > span,.rr-pass,.rr-strides > div').evaluateAll(es=>es.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.innerText));
   assert.deepEqual(overflow,[],s+' '+width);
   if(s==='tiled-transpose'&&!extra){
    assert.deepEqual(await w.locator('.rr-active').allTextContents(),['17','17','17']);
    const pairs=await w.locator('.rr-matrix-arrow').evaluateAll(es=>es.map(e=>{const a=e.getBoundingClientRect(),l=e.previousElementSibling.getBoundingClientRect(),r=e.nextElementSibling.getBoundingClientRect();return a.left>=l.right-1&&a.right<=r.left+1&&a.top>=l.top&&a.bottom<=l.bottom;}));assert.ok(pairs.every(Boolean));
   }
   if(s==='tiled-transpose'&&extra)assert.deepEqual(await w.locator('.rr-bank').allTextContents(),['B0','B8','B16','B24','B0','B8','B16','B24','B0','B9','B18','B27','B4','B13','B22','B31']);
   if(s==='matmul')assert.equal(await w.locator('.rr-result').innerText(),'out[0, 0] = '+lessons[s].cases[extra?1:0].expected[0]);
   if(extra)assert.equal(await p.locator('.memory-investigation-return a').getAttribute('href'),'#lesson/'+s);
   else assert.equal(await p.locator('.lesson-resources a[href="#investigate/'+s+'"]').count(),1);
   if(screenshots){const prefix=screenshots+'/'+width+'-'+theme+'-'+s+(extra?'-lab':'');
      await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:prefix+'-viewport.png'});await w.screenshot({path:prefix+'-worked.png'});
      if([390,820].includes(width))await p.locator('main article').screenshot({path:prefix+'-full.png'});
   }
  }assert.deepEqual(errors,[]);await p.close();
 }
});
test('all suggested Python edits, actual simulator results and notebook exports',{timeout:180000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t);
 for(const s of slugs)for(const extra of [false,true]){
  const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await p.goto(route(url,s,extra));
  const index=extra?1:0,f=lessons[s].cases[index],base=await code(s,f),id=n=>p.locator('#'+n),editor=p.getByRole('textbox',{name:'Python program source'});
  await editor.waitFor();assert.equal(await id('case').inputValue(),String(index));
  const staticHTML=await p.locator('.reuse-worked').innerHTML();
  async function edit(py){await editor.press('Control+a');await p.keyboard.insertText(py);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();assert.equal(await id('memory-observed').isVisible(),false);assert.equal(await p.locator('.reuse-worked').innerHTML(),staticHTML);}
  async function run(py,expected,check){
   const {visibleOutput}=await freshRun(p,s,index,f,py);
   const [line,...rest]=visibleOutput.split('\n');if(expected)approx(JSON.parse(line.split(' = ')[1]).flat(),expected);
   if(check)check(rest);assert.ok(await id('memory-observed').isVisible());
   t.diagnostic(s+(extra?' investigation':' main')+': '+rest.join(' | ')+' '+(await id('memory-observed').innerText()));
   return visibleOutput;
  }
  await run(base,f.expected);let edited;
  if(s==='tiled-transpose'){
   edited=add(base,extra?'print(result[12, 10])':'print(result[2, 5])');await edit(edited);await run(edited,f.expected,rest=>assert.equal(Number(rest[0]),extra?143:43));
   if(extra){edited=edited.replace('PADDING = 1','PADDING = 0');await edit(edited);await run(edited,f.expected,rest=>assert.equal(Number(rest[0]),143));}
  }else if(s==='matmul'){
   edited=extra?add(base,'a_host[0, 0] += 1','    a = cuda.to_device(a_host)'):add(base,'print(result[0, 1], a_host[0] @ b_host[:, 1])');
   let expected=[...f.expected];if(extra)for(let i=0;i<f.scalars.n;i++)expected[i]+=f.buffers.b.values[i];await edit(edited);await run(edited,expected,extra?null:rest=>approx(rest[0].split(/\s+/).map(Number),[expected[1],expected[1]]));
  }else{
   edited=add(base,extra?'print(np.isfinite(result).all())':'print(result.sum(axis=1))');await edit(edited);
   await run(edited,f.expected,rest=>extra?assert.equal(rest.at(-1),'True'):approx(rest[0].slice(1,-1).trim().split(/\s+/).map(Number),[1,1]));
   if(extra){
    const unshift=edited.replaceAll('math.exp(values[row, col] - row_max)','math.exp(values[row, col])');await edit(unshift);
    await run(unshift,null,rest=>assert.equal(rest.at(-1),'False'));if(screenshots)await p.locator('.run-console').screenshot({path:screenshots+'/softmax-overflow.png'});
    await edit(edited);await run(edited,f.expected,rest=>assert.equal(rest.at(-1),'True'));
   }
  }
  if(screenshots)await p.locator('.run-console').screenshot({path:screenshots+'/'+s+(extra?'-lab':'')+'-result.png'});
  const [d]=await Promise.all([p.waitForEvent('download'),id('download-notebook').click()]);const book=JSON.parse(await readFile(await d.path(),'utf8'));
  assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source.split('\n').slice(1).join('\n'),edited);
  assert.ok(book.cells.some(c=>c.metadata.cuda_lab?.task==='starter'&&c.source.endsWith(base)));
  if(screenshots)await writeFile(screenshots+'/'+s+(extra?'-lab':'')+'.ipynb',JSON.stringify(book));
  assert.deepEqual(errors,[]);await p.close();
 }
});
test('saved alternate case survives returning to the fixed worked example',{timeout:60000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t),p=await browser.newPage();await p.goto(route(url,'matmul',true));
 const editor=p.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
 await editor.press('Control+a');await p.keyboard.insertText('# saved square work\n'+await code('matmul',lessons.matmul.cases[1]));
 await p.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
 await p.locator('#prediction').fill('Square case prediction');await p.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
 await p.goto(route(url,'matmul'));await p.locator('#memory-case').waitFor();await p.locator('#memory-starter').click();assert.equal(await p.locator('#case').inputValue(),'0');
 await p.locator('#editor-tools > summary').click();await p.locator('#parallel-saved-cases [data-case="1"]').click();assert.match(await editor.innerText(),/saved square work/);assert.equal(await p.locator('#prediction').inputValue(),'Square case prediction');
});
