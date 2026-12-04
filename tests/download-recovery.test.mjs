import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,release,prefix,target} from './download-recovery-fixture.mjs';

test('Slow progressing large foreground video is not aborted and reports received versus verified', {timeout:100000}, async t=>{
 const h=await setup(t,'slow-foreground');
 assert.equal((await h.startDownload('slow')).hasNative,false);
 const progressing=await h.waitState(s=>s.label==='Receiving files'&&s.progress?.includes('received')&&s.bar>2000000);
 assert.match(progressing.progress,/received, .* verified of/);
 await h.capture('receiving');
 await h.finish();
 const requests=h.records.filter(r=>r.path===prefix+target&&r.event==='request');
 assert.equal(requests.length,1);
 const chunks=h.records.filter(r=>r.path===prefix+target&&r.event==='bytes');
 assert.ok(chunks.at(-1).t-chunks[0].t>15000);
 assert.equal(chunks.at(-1).sent,release.files.find(f=>f.path===target).bytes);
});

for(const fault of ['headers','body','disconnect','hash'])test('Foreground '+fault+' pauses explicitly, retains verified files and resumes', {timeout:100000}, async t=>{
 const h=await setup(t,'foreground-'+fault);
 await h.startDownload(fault);
 const failure=await h.waitState(s=>s.status==='Download paused'&&s.job?.state==='paused'&&s.actionVisible);
 assert.ok(failure.job.bytes>0&&failure.job.bytes<release.bytes);
 assert.equal(failure.job.wanted,false);
 assert.match(failure.reason,fault==='hash'?/did not match the release/:fault==='disconnect'?/Connection interrupted|No new file bytes/:/No new file bytes/);
 assert.match(failure.action,/Resume download in this tab/);
 await h.page.waitForFunction(()=>document.querySelector('#app-status-open .lab-header-badge')?.dataset.badge==='paused');
 await h.capture('paused');
 if(fault==='hash'){
   if(process.env.CUDA174_EVIDENCE){
     await h.id('app-status-close').click();
     await h.page.locator('header').first().screenshot({path:process.env.CUDA174_EVIDENCE+'/offline-paused.png'});
     await h.id('app-status-open').click();
   }
   // Error/retry remains legible and reachable in the existing modal.
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
     await h.page.setViewportSize({width,height:900});await h.page.emulateMedia({colorScheme:theme});
     const bounds=await h.id('download-update').boundingBox();
     assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);
     assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     await h.id('download-update').focus();assert.equal(await h.page.locator(':focus').getAttribute('id'),'download-update');
     await h.capture('paused-'+width+'-'+theme);
   }
   await h.page.setViewportSize({width:390,height:900});await h.page.emulateMedia({colorScheme:'light'});
 }
 if(fault==='disconnect'){
   await h.context.setOffline(true);await h.waitState(s=>s.actionDisabled&&!s.online);
   await h.context.setOffline(false);
 }
 h.normal();await h.resume();await h.finish();
 const old=h.records.filter(r=>r.path===prefix+target&&r.event==='request');
 assert.equal(old.length,2);
});

test('Actual quota refusal preserves verified files and learner work; freeing space enables retry',{timeout:100000},async t=>{
 const h=await setup(t,'quota');
 const cdp=await h.context.newCDPSession(h.page);
 const origin=new URL(h.URL).origin;
 await cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:3*1024*1024});
 await h.startDownload('normal');
 const failure=await h.waitState(s=>s.job?.state==='paused'&&s.actionVisible);
 assert.match(failure.reason,/storage is full/i);assert.ok(failure.job.bytes<release.bytes);
 await h.capture('quota-paused');
 await cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:100*1024*1024});
 await h.resume();await h.finish();
});
