import {chromium} from '/workspace/cuda119-a/node_modules/playwright-core/index.mjs';
import {lessons,modules} from '/workspace/cuda119-a/src/course.mjs';
import {standaloneProgram} from '/workspace/cuda119-a/src/host-program.mjs';
import {variant} from '/workspace/cuda119-a/src/guided-experiments.mjs';
import {readFile,writeFile,mkdir,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2],base='http://127.0.0.1:38719/',out=join(root,'targeted');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
const hash=s=>createHash('sha256').update(s).digest('hex');
async function download(page,locator,path){
  const [d]=await Promise.all([page.waitForEvent('download'),locator.click()]);
  await d.saveAs(path);return readFile(path);
}
async function record(file,data){await appendFile(join(out,file),JSON.stringify(data)+'\n');}
async function metrics(page){return page.evaluate(()=>({theme:document.documentElement.dataset.theme,width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,scrollY,focus:document.activeElement?.id||document.activeElement?.tagName,title:document.querySelector('h1')?.innerText,links:[...document.querySelectorAll('main a')].map(a=>[a.innerText,a.getAttribute('href')]),images:[...document.querySelectorAll('main img')].map(i=>[i.alt,i.getAttribute('src')])}));}
async function shot(page,label,fullPage=false){await page.screenshot({path:join(out,label+'.jpg'),type:'jpeg',quality:79,fullPage});}
try{
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce',hasTouch:true});
    for(const route of ['','compiler','gpu']){
      const key=width+'-'+theme+'-'+(route||'outline');
      await page.goto(base+(route?'#'+route:''));await page.locator('h1').waitFor();await page.evaluate(()=>document.fonts.ready);
      const data=await metrics(page);assert.equal(data.theme,theme);await shot(page,key+'-full',true);
      if(route==='gpu'){
        const worksheet=page.locator('#launch-resources');await worksheet.scrollIntoViewIfNeeded();
        data.worksheet=[];
        for(const [threads,shared] of [['64','8'],['256','8'],['256','16']]){
          await page.locator('#resource-threads').selectOption(threads);await page.locator('#resource-shared').selectOption(shared);
          data.worksheet.push({threads,shared,result:await page.locator('#resource-result').innerText(),limits:await page.locator('#resource-limits').innerText()});
          await shot(page,key+'-'+threads+'-'+shared);
        }
      }else{
        const focus=route==='compiler'?page.locator('#download-compiler-notebook'):page.locator('main a').first();
        await focus.focus();await shot(page,key+'-focus');data.focusAfter=await metrics(page);
      }
      if(width===390&&theme==='light'&&route==='compiler')await download(page,page.locator('#download-compiler-notebook'),join(out,'compiler.ipynb'));
      if(width===390&&theme==='light'&&route==='gpu')await download(page,page.getByRole('link',{name:'Download the native investigations'}),join(out,'native.zip'));
      await record('resources.jsonl',{key,...data});
    }
    await page.close();
  }
  for(const [width,theme] of [[390,'light'],[820,'dark']]){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce',hasTouch:true,deviceScaleFactor:1});
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    const errors=[];page.on('pageerror',e=>errors.push(String(e)));
    const id=x=>page.locator('#'+x),editor=page.getByRole('textbox',{name:'Python program source'});
    const key=width+'-'+theme;
    const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    let slug,index,f;
    async function open(s,i){
      slug=s;index=i;f=lessons[s].cases[i];await page.goto(base+'#lesson/'+s);await editor.waitFor();
      if(await id('case').isVisible()&&await id('case').inputValue()!==String(i))await id('case').selectOption(String(i));
      if(await id('case').isVisible())assert.equal(await id('case').inputValue(),String(i));
      return standaloneProgram(await readFile('/workspace/cuda119-a/src/kernels/'+s+'.py','utf8'),f);
    }
    async function edit(source){await editor.press('Control+a');await page.keyboard.insertText(source);await saved();}
    async function run(label,source,expected,extra=[]){
      const prefix=key+'-'+label;
      await id('editor-tools').evaluate(e=>e.open=true);
      const py=await download(page,id('download-source'),join(out,prefix+'.py'));
      assert.equal(py.toString(),source);await id('editor-tools').evaluate(e=>e.open=false);
      const prior=await page.evaluate(({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.[slug]?.[index]?.runId??null,{slug,index});
      await id('run').click();
      await page.waitForFunction(({slug,index,source,prior})=>{const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.[slug]?.[index];return r?.source===source&&r.runId&&r.runId!==prior&&r.status==='Ran in GPGPU-Sim.'},{slug,index,source,prior},{timeout:90000});
      const result=await page.evaluate(({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results[slug][index],{slug,index});
      assert.equal(result.caseId,f.id);assert.equal(result.launchReport.runId,result.runId);
      const visible=await id('run-output').innerText();assert.equal(visible.trim(),result.output.trim());
      const [line,...rest]=result.output.split('\n');const actual=JSON.parse(line.slice(line.indexOf('=')+2));
      if(expected!==null){assert.deepEqual(actual,expected);assert.deepEqual(rest,extra);}
      else assert.ok(Array.isArray(actual)&&actual.length===4,'race observation only');
      const nb=JSON.parse(await download(page,id('download-notebook'),join(out,prefix+'.ipynb')));
      const code=nb.cells.find(c=>c.metadata.cuda_lab?.task==='exported');assert.equal(code.source.split('\n').slice(1).join('\n'),source);
      await id('console-title').evaluate(e=>e.scrollIntoView({block:'start'}));await shot(page,prefix+'-console');
      await record('runs.jsonl',{key,label,slug,caseId:f.id,sourceSha256:hash(py),result,prior,visible,expected,oracle:expected===null?'non-atomic race: observation only, no deterministic prediction': 'independent arithmetic',prediction:await id('prediction-prompt').innerText(),notebookIntro:nb.cells[0].source,notebookExport:nb.cells.find(c=>c.source.startsWith('## Your exported program'))?.source,metrics:await metrics(page)});
    }
    let source=await open('reduction',1);await run('reduction-partial',source,[36,100,54]);
    source=await open('first-value',0);source=variant(source,['write73']);await edit(source);await run('first-73',source,[73]);
    source=variant(source,['originalHost']);await edit(source);await run('first-host',source,[73],['[0.0]']);
    await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved();await record('restore.jsonl',{key,afterRestore:await id('run-status').innerText(),prediction:await id('prediction-prompt').innerText()});await id('undo-restore').click();await saved();await record('restore.jsonl',{key,afterUndo:await id('run-status').innerText(),prediction:await id('prediction-prompt').innerText()});
    source=await open('histogram',1);source=variant(source,['plain']);await edit(source);await run('histogram-plain',source,null);
    source=await open('tiled-transpose',0);source=variant(source,['unpad']);await edit(source);await run('tile-unpadded',source,Array.from({length:8},(_,c)=>Array.from({length:8},(_,r)=>r*8+c+1)));
    source=await open('sync-debug',1);source=source.replace('kernel[2, 4]','kernel[1, 4]')+'\n# Custom safe launch, first block only\n';await edit(source);await run('sync-custom',source,[1,2,3,0,0,0,0,0]);
    for(const [s,reveal] of [['matmul','mat-reveal'],['precision','precision-reveal']]){
      await open(s,0);
      const el=id(reveal);await el.scrollIntoViewIfNeeded();await shot(page,key+'-'+s+'-before');
      const before=await page.locator('main').innerText();await el.locator('summary').press('Enter');await shot(page,key+'-'+s+'-after');
      await record('reveal.jsonl',{key,slug:s,before,after:await page.locator('main').innerText(),opened:await el.evaluate(e=>e.open),metrics:await metrics(page)});
    }
    await record('errors.jsonl',{key,errors});await page.close();
  }
  // Effective 200% viewport (not native browser zoom), both themes.
  for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width:720,height:900},deviceScaleFactor:2,colorScheme:theme,hasTouch:true});
    for(const s of ['first-value','reduction','histogram','tiled-transpose','matmul','precision','sync-debug','fusion']){
      await page.goto(base+'#lesson/'+s);await page.locator('#run').waitFor();
      await page.locator('#run').focus();await shot(page,'zoom-'+theme+'-'+s);await record('zoom.jsonl',{slug:s,theme,...await metrics(page),dpr:await page.evaluate(()=>devicePixelRatio)});
    }
    await page.close();
  }
}finally{await browser.close();}
