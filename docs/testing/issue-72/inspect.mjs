import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [out,axe,baseline]=process.argv.slice(2);
const cleanup=[],matrix=[],zoom=[],runs=[];
const t={after:fn=>cleanup.unshift(fn),diagnostic:console.log};
await mkdir(out,{recursive:true});
const oracle={balanced:[8,8,8,8],hot:[0,0,32,0]};
const codeLine='cuda.atomic.add(counts, tokens[i], 1)';
const plainLine='counts[tokens[i]] += 1';
const stateURL='#lesson/histogram';

try{
  const url=await serveBuild(t);
  const old=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')});
  const browser=await launchChromium(t);
  for(const [width,height] of [[320,740],[390,844],[820,1180],[1024,768],[1440,960]]){
    for(const theme of ['light','dark']){
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
      const get=id=>page.locator('#'+id);
      const action=(thread,name)=>page.locator(`#histogram-threads [data-thread="${thread}"][data-action="${name}"]`);
      const token=i=>page.locator(`#histogram-tokens [data-index="${i}"]`);
      const bin=i=>page.locator(`#histogram-bins [data-index="${i}"]`);
      const shot=async (name,target)=>{
        await target.evaluate(el=>el.scrollIntoView({block:'start'}));
        await page.screenshot({path:join(out,`${width}-${theme}-${name}.jpg`),type:'jpeg',quality:83});
      };
      const comparison=[390,820].includes(width);
      if(comparison){
        await page.goto(old+'#lesson/first-value');
        const worked=page.locator('#walkthrough .worked-example');
        await worked.waitFor();
        const next=page.locator('#walkthrough [data-next]');
        await next.press('Enter');
        assert.equal(await next.evaluate(el=>el===document.activeElement),true);
        await shot('lesson1',worked);
      }
      await page.goto(url+stateURL);
      await get('histogram-map').waitFor();
      const notes=get('prediction'),model=page.locator('.histogram-schedule');
      const modelCode=get('histogram-schedule-code');
      const pre=modelCode.locator('..');
      const separatePrediction=page.getByText('Suppose both threads read zero', {exact:false});
      assert.ok(await separatePrediction.isVisible());
      assert.equal(await get('histogram-schedule-title').locator('..').locator('details').evaluate(el=>el.open),false);
      assert.equal(await page.locator('.histogram-trace select').count(),1);
      assert.equal(await model.locator('[data-prev],[data-next],select').count(),0);
      assert.ok(await get('run').evaluate(el=>el.closest('.workbench-controls').previousElementSibling.matches('.prediction')));
      assert.ok(await get('histogram-experiment').isVisible());
      async function tapStable(button){
        await button.scrollIntoViewIfNeeded();
        const rect=await button.boundingBox(),scroll=await page.evaluate(()=>scrollY);
        await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
        assert.equal(await page.evaluate(()=>scrollY),scroll);
        assert.equal((await button.boundingBox()).y,rect.y);
      }
      function assertNoOverflow(){
        return page.evaluate(()=>{
          const root=document.documentElement,main=document.querySelector('article');
          const key=selector=>[...main.querySelectorAll(selector)].filter(el=>el.getClientRects().length);
          const clips=key('.histogram-trace pre,.histogram-trace button').filter(el=>el.scrollWidth>el.clientWidth+1 || (el.matches('button')&&el.scrollHeight>el.clientHeight+1));
          return {root:root.scrollWidth,width:root.clientWidth,clips:clips.map(el=>el.textContent)};
        }).then(result=>{
          assert.equal(result.root,result.width);
          assert.deepEqual(result.clips,[]);
        });
      }
      async function step(thread,name,expected,touch=false){
        const button=action(thread,name);
        await button.scrollIntoViewIfNeeded();
        await button.focus();
        const y=await page.evaluate(()=>scrollY);
        const counter=await get('histogram-counter').boundingBox();
        if(touch)await tapStable(button);
        else await button.press('Enter');
        assert.equal(await page.evaluate(()=>scrollY),y);
        assert.equal((await get('histogram-counter').boundingBox()).y,counter.y);
        assert.equal(await button.evaluate(el=>el===document.activeElement),true);
        assert.equal(await get('histogram-counter').innerText(),String(expected));
        assert.equal(await modelCode.locator('.current-line').getAttribute('data-phase'),name);
        assert.ok(await pre.evaluate(el=>{
          const active=el.querySelector('.current-line').getBoundingClientRect(),bounds=el.getBoundingClientRect();
          return active.top>=bounds.top&&active.bottom<=bounds.bottom&&active.left>=bounds.left&&active.right<=bounds.right;
        }));
        await assertNoOverflow();
      }
      await token(0).press('ArrowRight');
      assert.equal(await token(1).evaluate(el=>el===document.activeElement),true);
      assert.equal(await bin(1).getAttribute('aria-pressed'),'true');
      await tapStable(bin(2));
      assert.equal(await get('histogram-tokens').locator('[aria-pressed="true"]').count(),8);
      if(comparison)await shot('balanced',get('histogram-map').locator('.worked-body'));
      await get('case').selectOption('1');
      await tapStable(bin(2));
      assert.equal(await get('histogram-tokens').locator('[aria-pressed="true"]').count(),32);
      if(comparison){
        await shot('hot',get('histogram-map').locator('.worked-body'));
        await shot('prediction',get('histogram-schedule-title'));
      }
      await step(0,'read',0);
      await step(1,'read',0,true);
      await step(0,'write',1);
      await step(1,'write',1,true);
      assert.match(await get('histogram-why').innerText(),/lost/);
      if(comparison)await shot('lost',model);
      await get('histogram-reset').press('Enter');
      await step(1,'read',0);
      await step(1,'write',1);
      await step(0,'read',1);
      await step(0,'write',2);
      if(comparison)await shot('serial',model);
      await get('histogram-atomic').tap();
      await step(1,'add',1);
      await step(0,'add',2,true);
      if(comparison||width===320)await shot('atomic',model);
      await get('histogram-reset').press('Enter');
      await step(0,'add',1);
      await step(1,'add',2);
      assert.equal(await model.locator('[data-action="add"][aria-disabled="true"]').count(),2);
      await assertNoOverflow();
      await page.addScriptTag({path:axe});
      const violations=await page.evaluate(async()=>{
        const {violations}=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
        return violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}));
      });
      assert.deepEqual(violations,[]);
      assert.deepEqual(errors,[]);
      matrix.push({width,height,theme,violations,keyboard:true,touch:true,localGeometry:true,reducedMotion:true,overflow:false});
      if(comparison)await shot('practical',get('guided-title'));

      if(width===390&&theme==='light'){
        const source=page.getByRole('textbox',{name:'Python program source'});
        async function sourceFile(){
          await get('editor-tools').evaluate(el=>el.open=true);
          const d=page.waitForEvent('download');
          await get('download-source').click();
          const text=await readFile(await(await d).path(),'utf8');
          await get('editor-tools').evaluate(el=>el.open=false);
          return text;
        }
        async function edit(text){
          await source.press('Control+a');
          await page.keyboard.insertText(text);
        }
        async function run(caseId,kind,expected){
          assert.equal(await sourceFile(),expected);
          await get('run').click();
          await get('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
          const output=await get('run-output').innerText();
          const observed=JSON.parse(output.slice('counts = '.length));
          const reference=oracle[caseId];
          const atomic=kind!=='plain';
          if(atomic)assert.deepEqual(observed,reference);
          if(!atomic){
            assert.deepEqual([observed[0],observed[1],observed[3]],[0,0,0]);
            assert.ok(Number.isInteger(observed[2])&&observed[2]>=1&&observed[2]<=32);
          }
          const interpretation=await get('histogram-observed').innerText();
          if(!atomic&&observed[2]===32)assert.match(interpretation,/matches.*race can still lose increments/);
          else if(!atomic)assert.match(interpretation,/increments are missing/);
          else assert.match(interpretation,/match the CPU reference/);
          const ptx=await get('ptx-output').textContent();
          assert.match(ptx,/\.entry/);
          assert.equal(/\b(?:atom|red)\.[\w.]*add\./.test(ptx),atomic);
          runs.push({caseId,kind,source:expected,output,ptx,reference,total:32,interpretation});
          return observed[2];
        }
        await get('case').selectOption('0');
        await notes.fill('Predict eight in every bin, total 32.');
        await run('balanced','starter',await sourceFile());
        await get('case').selectOption('1');
        assert.equal(await get('histogram-observed').isVisible(),false);
        const hot=await sourceFile();
        await notes.fill('Predict 32 in bin 2, total 32.');
        await run('hot','starter',hot);
        await shot('atomic-console',get('console-title'));
        const plain=hot.replace(codeLine,plainLine);
        await edit(plain);
        assert.equal(await get('histogram-observed').isVisible(),false);
        assert.match(await get('run-status').innerText(),/Previous run/);
        const values=[];
        for(let i=0;i<4;i++)values.push(await run('hot','plain',plain));
        await notes.fill('Observed counts[2] '+values.join(', '));
        await shot('plain-console',get('console-title'));
        await edit(hot);
        assert.equal(await get('histogram-observed').isVisible(),false);
        await run('hot','restored',hot);
        await shot('restored-console',get('console-title'));
        assert.equal(await notes.inputValue(),'Observed counts[2] '+values.join(', '));
      }
      await page.close();
    }
  }
  const profile=await mkdtemp(join(tmpdir(),'cuda72-zoom-'));
  cleanup.unshift(()=>rm(profile,{recursive:true,force:true}));
  const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  cleanup.unshift(()=>context.close());
  const settings=await context.newPage();
  await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of ['light','dark']){
    const page=await context.newPage();
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.goto(url+stateURL);
    await page.waitForFunction(()=>devicePixelRatio===2);
    await page.locator('#histogram-threads [data-thread="1"][data-action="read"]').press('Enter');
    await page.locator('#histogram-threads [data-thread="0"][data-action="read"]').press('Enter');
    const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));
    assert.equal(geometry.width,geometry.content);
    assert.match(await page.locator('#histogram-what').innerText(),/Thread A read 0/);
    zoom.push({theme,...geometry});
    await page.locator('.histogram-schedule').evaluate(el=>el.scrollIntoView({block:'start'}));
    await page.bringToFront();
    const cdp=await context.newCDPSession(page);
    const shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:83,fromSurface:false});
    await writeFile(join(out,`200-percent-${theme}.jpg`),Buffer.from(shot.data,'base64'));
    await cdp.detach();
    await page.close();
  }
  console.log('Verified ten rendered journeys, seven real simulator runs and native 200% zoom in both themes.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,matrix,zoom,runs},null,2)+'\n');
  for(const fn of cleanup)await fn();
}
