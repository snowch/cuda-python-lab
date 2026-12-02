import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setup} from './download-recovery-fixture.mjs';

test('Stale missing native job is recovered on reload; cancel/retry uses exact job IDs', {timeout:100000}, async t=>{
 const h=await setup(t,'stale-native-record',{native:true});
 const before=await h.startDownload('missing-headers');
 if(!before.hasNative){t.skip('Chromium does not expose native Background Fetch');return;}
 const busy=await h.waitState(s=>s.job?.state==='background'&&s.nativeState);
 const old=busy.job;
 await h.id('cancel-download').click();await h.waitState(s=>s.job?.state==='paused'&&!s.nativeState&&s.job.nativeImported);
 // Model a persisted record left behind after browser registration vanished.
 // This is an explicit injected stale record; earlier transfer was real.
 const stale={...old,id:'cuda-python-lab-'+randomUUID()};
 await h.page.evaluate(async job=>{
   const meta=(await caches.keys()).find(k=>k.endsWith('status-v1')),cache=await caches.open(meta);
   await cache.put(new URL('/cuda-python-lab/__download_request_v1__',location.origin),new Response(JSON.stringify({...job,wanted:true,state:'background',nativeImported:false,error:null})));
 },stale);
 await h.reopen();
 const stopped=await h.waitState(s=>s.job?.id===stale.id&&s.job?.state==='paused'&&s.actionVisible&&/no longer available/.test(s.reason));
 assert.equal(stopped.job.id,stale.id);assert.match(stopped.reason,/no longer available/);await h.capture('missing-registration');
 h.normal();await h.resume();await h.finish();
});

test('A vanished persisted job cannot leave an overlapping native download on retry',{timeout:100000},async t=>{
 const h=await setup(t,'orphan-native-record',{native:true});
 const before=await h.startDownload('missing-headers');
 if(!before.hasNative){t.skip('Chromium does not expose native Background Fetch');return;}
 const busy=await h.waitState(s=>s.job?.state==='background'&&s.nativeState);
 const oldId=busy.job.id;
 // Controlled storage-loss fixture while the native transaction is real.
 await h.page.evaluate(async()=>{
   const meta=(await caches.keys()).find(k=>k.endsWith('status-v1')),cache=await caches.open(meta);
   await cache.delete(new URL('/cuda-python-lab/__download_request_v1__',location.origin));
 });
 await h.reopen();h.normal();
 await h.id('download-update').filter({hasText:'Save offline copy'}).waitFor({state:'visible'});
 await h.id('download-update').click();
 await h.waitState(s=>s.job?.id&&s.job.id!==oldId);
 assert.equal(await h.page.evaluate(async id=>!!(await (await navigator.serviceWorker.ready).backgroundFetch.get(id))&&!((await (await navigator.serviceWorker.ready).backgroundFetch.get(id))?.result),oldId),false);
 await h.finish();
});
