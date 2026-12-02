import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setup,release,prefix,target} from './download-recovery-fixture.mjs';

test('Actual native stalled headers recover with no page progress events, close/reopen and exact-ID retry', {timeout:120000}, async t=>{
 const h=await setup(t,'native-stall-reopen',{native:true,suppressProgress:true});
 const before=await h.startDownload('missing-headers');
 if(!before.hasNative){t.skip('Chromium does not expose native Background Fetch; actual foreground tests still run');return;}
 const busy=await h.waitState(s=>s.job?.state==='background'&&s.nativeState?.downloaded===0);
 assert.ok(busy.job.cachedBytes>0);assert.match(busy.progress,/0\.0 MB received, .* verified/);
 const oldId=busy.job.id;await h.capture('native-plateau');
 await h.reopen(); // native transfer is actual, monitor is owned by the worker
 const failure=await h.waitState(s=>s.job?.state==='paused'&&s.actionVisible,45000);
 assert.equal(failure.job.id,oldId);assert.equal(failure.job.wanted,false);
 assert.match(failure.reason,/No new download bytes arrived for 20 seconds/);
 await h.capture('native-paused');
 // Keep the explicit foreground retry active while a second tab attempts
 // stale cancellation and a duplicate operation.
 h.setFault('slow');await h.resume();
 const successor=await h.waitState(s=>s.job?.id!==oldId&&s.job?.state==='foreground');
 const other=await h.context.newPage();await other.goto(h.URL+'#lesson/first-value');
 await other.getByRole('textbox',{name:'Python program source'}).waitFor();
 await h.rpc('CANCEL',{id:oldId},other);
 await assert.rejects(h.rpc('PREPARE',{release,requestDownload:true,mode:'offline',save:true,requestId:'cuda-python-lab-'+randomUUID()},other),/Another window/);
 const current=await h.state('after-stale-and-duplicate');assert.equal(current.job.id,successor.job.id);
 assert.equal(current.job.wanted,true);
 // Controlled late UI message from the old job cannot replace new progress.
 await h.page.evaluate(id=>navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{type:'DOWNLOAD_PROGRESS',id,progress:{bytes:0,total:1,stage:'verified'}}})),oldId);
 assert.notEqual(await h.id('asset-progress').getAttribute('max'),'1');
 await other.close();await h.finish();
});

test('Actual progressing native video stays active with page progress listeners suppressed',{timeout:100000},async t=>{
 const h=await setup(t,'native-slow',{native:true,suppressProgress:true});
 const before=await h.startDownload('slow');
 if(!before.hasNative){t.skip('Chromium does not expose native Background Fetch');return;}
 const receiving=await h.waitState(s=>s.job?.state==='background'&&s.nativeState?.downloaded>0&&s.progress?.includes('received'));
 assert.match(receiving.progress,/received, .* verified of/);await h.capture('receiving');
 await h.finish();
 const chunks=h.records.filter(r=>r.path===prefix+target&&r.event==='bytes');
 assert.ok(chunks.at(-1).t-chunks[0].t>20000);assert.equal(chunks.at(-1).sent,release.files.find(f=>f.path===target).bytes);
 assert.equal(h.records.filter(r=>r.path===prefix+target&&r.event==='request').length,1);
});
