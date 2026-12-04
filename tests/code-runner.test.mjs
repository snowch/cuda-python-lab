// Copyright © 2026 Christopher Snow.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CodeRunner} from '../src/code-runner.mjs';
function fixture(options={}){
 let now=0,id=0;const jobs=new Map(),workers=[];
 const runner=new CodeRunner({makeWorker:()=>{const worker={sent:[],postMessage(data){this.sent.push(data);},terminate(){this.dead=true;},reply(data){this.onmessage({data});}};workers.push(worker);return worker;},idleMs:300_000,...options,now:()=>now,later:(fn,ms)=>{jobs.set(++id,{fn,at:now+ms});return id;},cancel:id=>jobs.delete(id)});
 return {runner,workers,advance:ms=>{now+=ms;for(const [id,job]of [...jobs])if(jobs.has(id)&&job.at<=now){jobs.delete(id);job.fn();}}};
}
test('reuses one worker across clients, while messages/results belong to each current run',()=>{
 const {runner:r,workers:w}=fixture(),a=[],b=[],first={};
 r.execute(first,'worker',{source:'one'},data=>a.push(data));w[0].reply({stage:'Compiling',ready:true});w[0].reply({stdout:'1'});
 r.detach(first);assert.equal(r.state,'ready');assert.equal(w[0].dead,undefined);
 r.execute({},'worker',{source:'two'},data=>b.push(data));w[0].reply({stdout:'2'});
 assert.equal(w.length,1);assert.equal(r.boots,1);assert.equal(a.at(-1).stdout,'1');assert.equal(b.at(-1).stdout,'2');
});
test('idle release counts from completion and never interrupts a running job',()=>{
 const {runner:r,workers:w,advance}=fixture();r.timeoutMs=900_000;
 r.execute({},'worker',{},()=>{});advance(300_001);assert.equal(w[0].dead,undefined);
 w[0].reply({stdout:'done'});advance(299_999);assert.equal(r.state,'ready');advance(1);assert.equal(r.state,'stopped');assert.ok(w[0].dead);
});
test('explicit stop cancels the owner, ignores late replies and allows a fresh worker',()=>{
 const {runner:r,workers:w}=fixture(),a=[],b=[];r.execute({},'worker',{},d=>a.push(d));r.release();assert.equal(a.at(-1).cancelled,true);
 r.execute({},'worker',{},d=>b.push(d));w[0].reply({stdout:'stale'});assert.equal(b.length,0);w[1].reply({stdout:'new'});assert.equal(b.at(-1).stdout,'new');assert.equal(r.boots,2);
});
test('timeout and crashes release memory and next run can start again',()=>{
 const {runner:r,workers:w,advance}=fixture(),replies=[];r.execute({},'worker',{},d=>replies.push(d));advance(90_000);assert.match(replies.at(-1).error,/timed out/);assert.equal(r.worker,null);
 r.execute({},'worker',{},d=>replies.push(d));w[1].onerror({message:'crashed'});assert.equal(replies.at(-1).error,'crashed');assert.equal(r.state,'stopped');
});
test('a second client cannot replace the busy job, and detaching another client cannot cancel it',()=>{
 const {runner:r,workers:w}=fixture(),owner={},other={},a=[],b=[];r.execute(owner,'worker',{},d=>a.push(d));r.execute(other,'worker',{},d=>b.push(d));assert.match(b[0].error,/in progress/);r.detach(other);assert.equal(w[0].dead,undefined);w[0].reply({stdout:'owner'});assert.equal(a.at(-1).stdout,'owner');
});
test('manual startup prepares without running code, and compile errors keep the toolchain ready',()=>{
 const {runner:r,workers:w}=fixture();r.configure('worker',{assets:{verified:true}});r.start();assert.equal(w[0].sent[0].type,'prepare');w[0].reply({prepared:true});assert.equal(r.state,'ready');assert.equal(r.reason,'Ready to compile and run your code.');assert.equal(r.completedRuns,0);assert.equal(r.lastRunMs,null);
 r.execute({},'worker',{},()=>{});w[0].reply({compileError:true,diagnostics:'bad source'});assert.equal(r.state,'ready');assert.equal(r.boots,1);
});

test('Compile during manual startup waits, then runs automatically on the same worker',()=>{
 const {runner:r,workers:w}=fixture(),client={},replies=[];r.configure('worker',{assets:{}});r.start();
 r.execute(client,'worker',{source:'queued'},d=>replies.push(d));assert.equal(w[0].sent.length,1);assert.match(replies[0].stage,/Waiting/);
 w[0].reply({prepared:true});assert.equal(w[0].sent.length,2);assert.equal(w[0].sent[1].source,'queued');assert.equal(r.boots,1);
 w[0].reply({stdout:'7'});assert.equal(replies.at(-1).stdout,'7');assert.equal(r.state,'ready');
});
test('stopping or detaching a queued compile cancels startup without running that code',()=>{
 for(const detach of [false,true]){
  const {runner:r,workers:w}=fixture(),client={},replies=[];r.configure('worker',{});r.start();r.execute(client,'worker',{source:'never run'},d=>replies.push(d));
  if(detach)r.detach(client);else r.release();assert.equal(replies.at(-1).cancelled,true);assert.equal(w[0].sent.length,1);assert.equal(r.state,'stopped');
 }
});
test('startup errors reach the queued compile without leaving an editor waiting',()=>{
 const {runner:r,workers:w}=fixture(),replies=[];r.configure('worker',{});r.start();r.execute({},'worker',{source:'queued'},d=>replies.push(d));w[0].reply({error:'missing binary'});
 assert.equal(replies.at(-1).error,'missing binary');assert.equal(r.state,'stopped');assert.equal(r.pending,null);
});

test('default idle policy is thirty minutes and settings keep the last completion as the deadline origin',()=>{
 assert.equal(new CodeRunner().idleMs,1800000);
 const {runner:r,workers:w,advance}=fixture();r.execute({},'worker',{},()=>{});w[0].reply({stdout:'done'});advance(240000);
 r.setIdleMinutes(30);advance(1560000-1);assert.equal(r.state,'ready');advance(1);assert.equal(r.state,'stopped');
});
test('shortening an expired idle policy releases memory; changing it during a run does not interrupt code',()=>{
 const {runner:r,workers:w,advance}=fixture({idleMs:1800000,timeoutMs:3600000});r.execute({},'worker',{},()=>{});r.setIdleMinutes(5);advance(600000);assert.equal(w[0].dead,undefined);
 w[0].reply({stdout:'done'});r.setIdleMinutes(30);advance(600000);r.setIdleMinutes(5);assert.equal(r.state,'stopped');assert.equal(r.wasmBytes,0);
});
test('telemetry updates allocation without completing a job; elapsed time includes queued startup and survives memory release',()=>{
 const {runner:r,workers:w,advance}=fixture();r.configure('worker',{});r.start();advance(1000);r.execute({},'worker',{source:'queued'},()=>{});advance(2000);
 w[0].reply({telemetry:{wasmBytes:67108864}});assert.ok(r.busy);assert.equal(r.wasmBytes,67108864);assert.equal(r.lastRunMs,null);
 w[0].reply({prepared:true,wasmBytes:67108864});advance(1500);w[0].reply({stdout:'done',wasmBytes:67108864});assert.equal(r.lastRunMs,3500);assert.equal(r.completedRuns,1);
 r.release();assert.equal(r.wasmBytes,0);assert.equal(r.lastRunMs,3500);
});
test('Python program errors keep the toolchain and do not count as completed runs',()=>{
 const {runner:r,workers:w}=fixture(),replies=[];
 r.execute({},'',{},reply=>replies.push(reply));w[0].reply({error:'SyntaxError',programError:true});
 assert.equal(r.state,'ready');assert.equal(r.boots,1);assert.equal(r.completedRuns,0);assert.equal(r.lastRunMs,null);assert.equal(replies.at(-1).error,'SyntaxError');
 r.execute({},'',{},()=>{});w[0].reply({stdout:'recovered'});assert.equal(r.boots,1);assert.equal(r.completedRuns,1);
});
test('only infrastructure download failures emit runtime recovery',()=>{
 const {runner:r,workers:w}=fixture(),seen=[];r.addEventListener('runtime-load-error',event=>seen.push(event.detail));
 r.execute({},'worker',{},()=>{});w[0].reply({error:'name is not defined',programError:true});assert.equal(seen.length,0);
 r.execute({},'worker',{},()=>{});w.at(-1).reply({error:'archive unavailable',runtimeLoad:true});assert.equal(seen.length,1);assert.equal(seen[0].error,'archive unavailable');
});

test('a worker import failure during startup opens infrastructure recovery',()=>{
 const {runner:r,workers:w}=fixture(),seen=[];r.addEventListener('runtime-load-error',event=>seen.push(event.detail));r.execute({},'worker',{},()=>{});w[0].onerror({message:'Worker import failed'});assert.equal(seen.length,1);assert.equal(seen[0].runtimeLoad,true);
});

test('availability follows actual lifecycle, not normal program results',()=>{
 const {runner:r,workers:w}=fixture();assert.equal(r.availability,'neutral');
 r.execute({},'worker',{},()=>{});assert.equal(r.availability,'busy');
 w[0].reply({stage:'Running'});assert.equal(r.availability,'busy');
 w[0].reply({stdout:'done'});assert.equal(r.availability,'ready');
 r.execute({},'worker',{},()=>{});w[0].reply({error:'SyntaxError',programError:true});assert.equal(r.availability,'ready');
 r.execute({},'worker',{},()=>{});w[0].onerror({message:'Crash'});assert.equal(r.availability,'unavailable');
 r.execute({},'worker',{},()=>{});assert.equal(r.availability,'busy');
 w[1].reply({stdout:'recovered'});assert.equal(r.availability,'ready');r.release();assert.equal(r.availability,'neutral');
 r.execute({},'worker',{},()=>{});r.release();assert.equal(r.availability,'neutral');
});

import {launchChromium,serveBuild} from './browser-support.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
test('real runner availability overlay and responsive header retain local results and keyboard/touch controls',{timeout:150000},async t=>{
 const url=await serveBuild(t),browser=await launchChromium(t);
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),runner=page.locator('#code-runner-open'),badge=runner.locator('.lab-header-badge'),editor=page.getByRole('textbox',{name:'Python program source'});
 const evidence=process.env.CUDA174_EVIDENCE,history=[];
 if(evidence)await mkdir(evidence,{recursive:true});
 const capture=async name=>{if(evidence)await page.locator('header').first().screenshot({path:join(evidence,name+'.png')});};
 const expectState=async state=>{
  await page.waitForFunction(state=>document.querySelector('#code-runner-open .lab-header-badge')?.dataset.badge===state,state,{timeout:90000});
  const label=await runner.getAttribute('aria-label');history.push({state,label});assert.match(label,/^Code runner: /);
  assert.equal(await badge.getAttribute('aria-hidden'),'true');
  assert.equal(await badge.locator('svg').count(),1);
  assert.equal(await badge.locator('svg').evaluate(el=>getComputedStyle(el).animationName),'none');
 };
 await page.goto(url+'#lesson/first-value');await editor.waitFor();await expectState('neutral');await capture('initial');
 await page.evaluate(()=>{
   window.runnerStatusEvents=[];
   const runner=window.cudaPythonCodeRunner;
   new MutationObserver(()=>{const button=document.querySelector('#code-runner-open');window.runnerStatusEvents.push({runtime:runner.state,badge:button.querySelector('.lab-header-badge')?.dataset.badge});})
     .observe(document.querySelector('#code-runner-open'),{attributes:true,attributeFilter:['data-state','data-runner-availability'],childList:true,subtree:true});
 });
 await runner.tap();await page.locator('[data-runner-start]').tap();await expectState('busy');await page.keyboard.press('Escape');await capture('initialising');
 await expectState('ready');await capture('ready');assert.equal(await page.locator('#run-output').textContent(),'');
 await page.locator('#run').tap();await expectState('busy');await capture('executing');
 await page.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});await expectState('ready');
 assert.equal(await page.locator('#run-output').textContent(),'out = [42.0]');
 await page.evaluate(()=>location.hash='lesson/vector-add');await page.getByRole('heading',{name:'One thread, one element',exact:true}).first().waitFor();await expectState('ready');
 await page.evaluate(()=>location.hash='lesson/first-value');await editor.waitFor();
 await editor.press('ControlOrMeta+a');await page.keyboard.insertText('raise ValueError("learner result")');await page.locator('#run').tap();
 await page.locator('#run-output').filter({hasText:'learner result'}).waitFor({timeout:90000});await expectState('ready');await capture('program-error-ready');
 for(const width of [320,360,390,820,1440])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});
  const control=page.locator('#theme');const wanted=theme==='dark'?'Switch to dark theme':'Switch to light theme';if(await control.getAttribute('aria-label')===wanted)await control.tap();
  await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
  const label=runner.locator('.lab-runner-label'),icon=runner.locator('.lab-runner-icon');
  const [b,l,i,s]=await Promise.all([runner.boundingBox(),label.boundingBox(),icon.boundingBox(),badge.boundingBox()]);
  assert.equal(await label.textContent(),'Code runner');assert.ok(b.height>=48&&b.width>=48&&l.x+l.width<=b.x+b.width+0.5);
  assert.equal(s.width,15);assert.equal(s.height,15);assert.ok(Math.abs(s.x+s.width-i.x-i.width-5)<1);assert.ok(Math.abs(s.y+s.height-i.y-i.height-3)<1);
  assert.ok(Math.abs(l.y+l.height/2-i.y-i.height/2)<1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await runner.focus();await page.keyboard.press('Enter');await page.locator('#code-runner-dialog').waitFor();await page.keyboard.press('Escape');assert.equal(await runner.evaluate(el=>el===document.activeElement),true);
  await capture('after-'+width+'-'+theme);
 }
 for(const theme of ['light','dark']){
   await page.setViewportSize({width:780,height:1000});
   if(await page.locator('#theme').getAttribute('aria-label')===('Switch to '+theme+' theme'))await page.locator('#theme').tap();
   await page.evaluate(()=>document.documentElement.style.zoom='2');
   assert.ok(await page.locator('header').first().evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.ok((await runner.boundingBox()).height>=96);
   await capture('zoom-200-'+theme);
   await page.evaluate(()=>document.documentElement.style.zoom='');
 }
 await runner.tap();await page.locator('[data-runner-free]').tap();await expectState('neutral');await page.keyboard.press('Escape');await capture('freed');
 await runner.tap();await page.locator('[data-runner-start]').tap();await expectState('busy');await page.locator('[data-runner-stop]').tap();await expectState('neutral');await page.keyboard.press('Escape');await capture('cancelled');
 const events=await page.evaluate(()=>window.runnerStatusEvents);
 assert.ok(events.some(event=>event.runtime==='running'&&event.badge==='busy'));
 if(evidence)await writeFile(join(evidence,'runner-transitions.json'),JSON.stringify({history,events},null,2));
 await context.close();
});
