import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [out,axe,baseline]=process.argv.slice(2);
const cleanup=[],checks=[],zoom=[],runs=[];
const t={after:fn=>cleanup.unshift(fn),diagnostic:console.log};
const cases=[
  {id:'flags',width:8,n:7,reads:[5,4,2],values:[1,0,1,1,0,0,1]},
  {id:'weights',width:16,n:13,reads:[5,4,2,null],values:[2,4,0,3,1,5,0,0,1,2,3,4,1]},
];
await mkdir(out,{recursive:true});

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
      const lanes=get('scan-lanes'),lane=i=>lanes.locator(`[data-index="${i}"]`);
      const worked=page.locator('#scan-model .worked-example');
      const next=worked.locator('[data-next]'),prev=worked.locator('[data-prev]');
      const code=get('scan-code-panel');
      const flag=i=>get('scan-flags').locator(`[data-index="${i}"]`);
      const capture=[390,820].includes(width);
      const snap=async (name,locator)=> {
        await locator.evaluate(el=>el.scrollIntoView({block:'start'}));
        // Allow Chromium to paint the locally scrolled source before capturing it.
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        await page.screenshot({path:join(out,`${width}-${theme}-${name}.jpg`),type:'jpeg',quality:82});
      };
      if(capture){
        await page.goto(old+'#lesson/first-value');
        const first=page.locator('#walkthrough .worked-example');
        await first.waitFor();
        await first.locator('[data-next]').press('Enter');
        await snap('lesson1',first);
      }
      await page.goto(url+'#lesson/scan');
      await worked.waitFor();
      assert.equal(await page.locator('.scan-trace select').count(),1);
      assert.equal(await worked.locator('[data-prev]').count(),1);
      assert.equal(await worked.locator('[data-next]').count(),1);
      assert.equal(await get('scan-check').evaluate(el=>el.open),false);
      assert.ok(await get('scan-experiment').isVisible());
      assert.ok(await get('run').evaluate(el=>el.closest('.workbench-controls').previousElementSibling.matches('.prediction')));
      if(capture)await snap('prediction',get('scan-title'));

      async function tapStable(target){
        await target.scrollIntoViewIfNeeded();
        const rect=await target.boundingBox(),before=await page.evaluate(()=>scrollY);
        await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
        assert.equal(await page.evaluate(()=>scrollY),before);
        assert.equal((await target.boundingBox()).y,rect.y);
        assert.equal(await target.getAttribute('aria-pressed'),'true');
      }
      async function step(button=next){
        await button.scrollIntoViewIfNeeded();
        await button.focus();
        const y=await page.evaluate(()=>scrollY);
        const before=await lanes.boundingBox(),toolbar=await button.boundingBox();
        await button.press('Enter');
        assert.equal(await page.evaluate(()=>scrollY),y);
        assert.equal((await lanes.boundingBox()).y,before.y);
        assert.equal((await button.boundingBox()).y,toolbar.y);
        assert.equal(await button.evaluate(el=>el===document.activeElement),true);
        const active=await code.evaluate(panel=>{
          const box=panel.getBoundingClientRect();
          return [...panel.querySelectorAll('.current-line')].map(line=>{
            const r=line.getBoundingClientRect();
            return r.top>=box.top-1&&r.bottom<=box.bottom+1&&r.left>=box.left-1&&r.right<=box.right+1;
          });
        });
        assert.ok(active.length && active.every(Boolean),'active code stays inside the source panel');
      }
      const measured=[];
      for(const [index,config] of cases.entries()){
        if(index){
          await get('case').selectOption('1');
          assert.equal(await get('scan-positions').isVisible(),false);
          assert.match(await get('scan-weights-note').innerText(),/binary flags/);
        }
        assert.equal(await lanes.locator('button').count(),config.width);
        assert.equal(await lanes.locator('[data-padded="true"]').count(),config.width-config.n);
        await lane(6).press('ArrowRight');
        assert.equal(await lane(7).evaluate(el=>el===document.activeElement),true);
        await tapStable(lane(config.width-1));
        assert.match(await get('scan-selected').innerText(),/outside the input.*zero/);
        if(capture)await snap(config.id+'-load-padding',code);
        await step();
        assert.match(await lane(config.width-1).getAttribute('aria-label'),/Barrier Pad/);
        assert.equal(await lanes.getByRole('button',{name:/Barrier/}).count(),config.width);
        if(capture&&index===0)await snap(config.id+'-initial-barrier',code);
        await tapStable(lane(6));
        for(const [i,source] of config.reads.entries()){
          const distance=2**i;
          await step();
          assert.equal(await get('scan-stage').innerText(),`Read at distance ${distance}`);
          if(source===null)assert.match(await get('scan-selected').innerText(),/Below the distance/);
          else{
            assert.match(await get('scan-selected').innerText(),new RegExp('scratch\\['+source+'\\]'));
            assert.equal(await lane(source).getAttribute('data-partner'),'true');
          }
          if(capture&&i===0){
            await snap(config.id+'-read',code);
            if(index===0)await snap('flag-read-lanes',get('scan-lanes-title'));
          }
          const read=await lanes.getByRole('button').evaluateAll(es=>es.map(e=>e.children[1].textContent));
          await step();
          assert.equal(await get('scan-stage').innerText(),`Read barrier · ${distance}`);
          assert.deepEqual(await lanes.getByRole('button').evaluateAll(es=>es.map(e=>e.children[1].textContent)),read);
          assert.equal(await lanes.getByRole('button',{name:/Barrier/}).count(),config.width);
          if(capture&&i===0&&index===0)await snap(config.id+'-read-barrier',code);
          await step();
          assert.equal(await get('scan-stage').innerText(),`Update at distance ${distance}`);
          if(capture&&i===0&&index===0)await snap(config.id+'-update',code);
          await step();
          assert.equal(await get('scan-stage').innerText(),`Write barrier · ${distance}`);
          assert.equal(await lanes.getByRole('button',{name:/Barrier/}).count(),config.width);
          if(capture&&i===0&&index===0)await snap(config.id+'-write-barrier',code);
        }
        await step();
        assert.equal(await next.getAttribute('aria-disabled'),'true');
        assert.match(await lane(config.width-1).getAttribute('aria-label'),/Skip store Pad/);
        await tapStable(lane(config.n-1));
        assert.match(await get('scan-selected').innerText(),config.id==='weights'?/out\[12\] = 26/:/out\[6\] = 4/);
        const dimensions=await lanes.getByRole('button').evaluateAll(es=>es.map(element=>{
          const {width,height}=element.getBoundingClientRect();
          return {width,height,fit:element.scrollWidth<=element.clientWidth+1&&element.scrollHeight<=element.clientHeight+1};
        }));
        assert.ok(dimensions.every(e=>e.width>=44&&e.height>=44&&e.fit),JSON.stringify({width,theme,caseId:config.id,dimensions}));
        await step(prev);
        assert.match(await get('scan-stage').innerText(),/Write barrier/);
        await get('scan-reset').press('Enter');
        assert.match(await get('scan-count').innerText(),/^1 \/ /);
        if(!index){
          await tapStable(flag(1));
          assert.match(await get('scan-destination-note').innerText(),/no destination/);
          assert.equal(await get('scan-destinations').locator('[data-selected=true]').count(),0);
          await flag(1).press('ArrowRight');
          assert.equal(await flag(2).evaluate(el=>el===document.activeElement),true);
          assert.match(await get('scan-destinations').locator('[data-selected=true]').innerText(),/Slot 1 · input 2/);
          await tapStable(flag(6));
          assert.match(await get('scan-destination-note').innerText(),/4 − 1 gives destination 3/);
          if(capture)await snap('destinations',get('scan-positions'));
        }
        if(capture){
          await get('prediction').fill(config.values.map((_,i)=>config.values.slice(0,i+1).reduce((a,b)=>a+b,0)).join(', '));
          await get('run').click();
          await get('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
          const output=await get('run-output').innerText();
          const reference=config.values.map((_,i)=>config.values.slice(0,i+1).reduce((a,b)=>a+b,0));
          assert.deepEqual(JSON.parse(output.slice(6)),reference);
          const interpretation=await get('scan-observed').innerText();
          assert.match(interpretation,/match the CPU reference/);
          const ptx=await get('ptx-output').textContent();
          assert.match(ptx,/\bbar\.sync\b/);
          await get('editor-tools').evaluate(el=>el.open=true);
          const d=page.waitForEvent('download');
          await get('download-source').click();
          const source=await readFile(await(await d).path(),'utf8');
          await get('editor-tools').evaluate(el=>el.open=false);
          if(width===390&&theme==='light')runs.push({caseId:config.id,source,output,ptx,reference,interpretation});
          await snap(config.id+'-console',get('console-title'));
        }
        measured.push({caseId:config.id,lanes:config.width,minWidth:Math.min(...dimensions.map(e=>e.width)),steps:3+4*Math.log2(config.width)});
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.addScriptTag({path:axe});
      const violations=await page.evaluate(async()=>{
        const {violations}=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
        return violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}));
      });
      assert.deepEqual(violations,[]);
      assert.deepEqual(errors,[]);
      checks.push({width,height,theme,violations,keyboard:true,touch:true,stableGeometry:true,reducedMotion:true,overflow:false,measured});
      await page.close();
    }
  }
  const profile=await mkdtemp(join(tmpdir(),'cuda74-zoom-'));
  cleanup.unshift(()=>rm(profile,{recursive:true,force:true}));
  const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  cleanup.unshift(()=>context.close());
  const settings=await context.newPage();
  await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of ['light','dark']){
    const page=await context.newPage();
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.goto(url+'#lesson/scan');
    await page.waitForFunction(()=>devicePixelRatio===2);
    const next=page.locator('#scan-model [data-next]');
    await next.press('Enter');
    await next.press('Enter');
    assert.match(await page.locator('#scan-selected').innerText(),/scratch\[5\]/);
    const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));
    assert.equal(geometry.width,geometry.content);
    zoom.push({theme,...geometry});
    await page.locator('#scan-lanes').evaluate(el=>el.scrollIntoView({block:'center'}));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.bringToFront();
    const cdp=await context.newCDPSession(page);
    const shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:82,fromSurface:false});
    await writeFile(join(out,`200-percent-${theme}.jpg`),Buffer.from(shot.data,'base64'));
    await cdp.detach();
    await page.close();
  }
  console.log('Verified ten rendered scan journeys, actual starter outputs, and native 200% zoom in both themes.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,checks,zoom,runs},null,2)+'\n');
  for(const fn of cleanup)await fn();
}
