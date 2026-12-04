import {chromium} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';
const base='https://snowch.github.io/cuda-python-lab/', release=JSON.parse(fs.readFileSync('current-release.json'));
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const c=await b.newContext({viewport:{width:390,height:900},hasTouch:true});
await c.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
const p=await c.newPage(), log=(kind,data)=>fs.appendFileSync('live-events.jsonl',JSON.stringify({time:new Date().toISOString(),kind,...data})+'\n');
const errors=[];
p.on('pageerror',e=>{errors.push(e.message);log('pageerror',{message:e.message})});
c.on('requestfailed',r=>log('requestfailed',{url:r.url(),failure:r.failure()}));
c.on('response',r=>log('response',{url:r.url(),status:r.status(),serviceWorker:r.fromServiceWorker()}));
try {
 console.log('Chromium',b.version());
 await p.goto(base,{timeout:60000});await p.locator('#lesson-nav .lesson-link').first().waitFor({state:'attached',timeout:60000});
 const links=await p.locator('#lesson-nav .lesson-link').evaluateAll(a=>a.map(e=>({href:e.getAttribute('href'),label:e.innerText||e.textContent})));
 assert.equal(links.length,53);assert.equal(new Set(links.map(x=>x.href)).size,53);
 await p.screenshot({path:'live-outline-390.jpg',type:'jpeg',quality:85,fullPage:true});
 await p.setViewportSize({width:820,height:1000});await p.screenshot({path:'live-outline-820.jpg',type:'jpeg',quality:85,fullPage:true});
 for(const l of links){
  await p.goto(base+l.href,{waitUntil:'domcontentloaded'});
  await p.locator('main h1').waitFor({timeout:45000});
  await p.locator('#run, #architecture-model').first().waitFor({state:'attached',timeout:45000});
  const state=await p.evaluate(()=>({url:location.href,title:document.querySelector('main h1')?.innerText,release:document.querySelector('meta[name="gpu-release"]')?.content,online:navigator.onLine,hasModel:!!document.querySelector('#architecture-model'),hasRun:!!document.querySelector('#run')}));
  assert.equal(state.release,release.id);assert.equal(state.url,base+l.href);assert.ok(l.label.includes(state.title),JSON.stringify({l,state}));assert.ok(state.online);
  console.log(l.href,state.title);log('route',{...state,expected:l.label});
  if(l===links[0]||l===links.at(-1))await p.screenshot({path:'live-'+l.href.split('/').at(-1)+'.jpg',type:'jpeg',quality:85});
 }
 assert.deepEqual(errors,[]);console.log('PASS: 53 routes');
} catch(e){log('failure',{error:String(e),url:p.url()});await p.screenshot({path:'live-failure.jpg'});throw e;}finally{await b.close();}
