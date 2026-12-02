// Supplemental actual prior publication → candidate worker verification.
// Requires reconstructed prior pinned assets. No fake release or native API.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '/workspace/cuda-139/node_modules/playwright-core/index.mjs';

test('Actual older published client with new worker recovers stalled native save and update; previous active release survives',{timeout:180000},async t=>{
 const old=resolve(process.env.CUDA139_PUBLISHED_DIST||'');assert.ok(process.env.CUDA139_PUBLISHED_DIST);
 const next='/tmp/139-published/';
 const prior=JSON.parse(await readFile(join(old,'release.json'),'utf8')),candidate=JSON.parse(await readFile(join(next,'release.json'),'utf8'));
 assert.notEqual(prior.id,candidate.id);
 const evidence=process.env.CUDA139_EVIDENCE;
 let publication=old,fault='normal',allowed=new Set(),held=new Set();
 const records=[],samples=[],clock=Date.now(),now=()=>Date.now()-clock;
 const mime={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',wasm:'application/wasm',mp4:'video/mp4',webp:'image/webp',vtt:'text/vtt'};
 const server=createServer(async(req,res)=>{
   const path=new URL(req.url,'http://localhost').pathname.replace(/^\/cuda-python-lab\//,'')||'index.html';
   const folder=path==='sw.js'?next:path.startsWith('releases/'+prior.id+'/')?old:path.startsWith('releases/'+candidate.id+'/')?next:publication;
   let data;try{data=await readFile(join(folder,path));}catch{res.writeHead(404).end();return;}
   const oldFault=fault==='prior-headers'&&path.startsWith('releases/'+prior.id+'/')&&!path.endsWith('release.json')&&!allowed.has(path.slice(('releases/'+prior.id+'/').length));
   const newFault=fault==='update-body'&&path==='releases/'+candidate.id+'/media/coalescing/walkthrough.mp4';
   records.push({t:now(),path,fault:oldFault?'headers':newFault?'body':null,bytes:data.length});
   if(oldFault){held.add(res);res.on('close',()=>held.delete(res));return;}
   res.writeHead(200,{'Content-Type':mime[path.split('.').at(-1)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':'no-store'});
   if(newFault){res.flushHeaders();res.write(data.subarray(0,65536));held.add(res);res.on('close',()=>held.delete(res));return;}
   res.end(data);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/cuda-python-lab/';
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
 const browser=await chromium.launch({executablePath,channel:executablePath?undefined:'chromium'});
 t.diagnostic('Actual Chromium '+browser.version());
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
 const sample=async(name)=>{
   const value=await page.evaluate(async()=>{
     const meta=(await caches.keys()).find(k=>k.endsWith('status-v1')),cache=await caches.open(meta);
     async function read(key){const r=await cache.match(new URL('/cuda-python-lab/'+key,location.origin));return r?await r.json():null;}
     const job=await read('__download_request_v1__'),selection=await read('__app_status_state__');
     const reg=await navigator.serviceWorker.getRegistration();let native=null;
     if(job&&reg.backgroundFetch){const n=await reg.backgroundFetch.get(job.id);if(n)native={downloaded:n.downloaded,result:n.result};}
     return {job,selection,native,hasNative:!!reg.backgroundFetch,running:document.querySelector('meta[name="gpu-release"]').content,status:document.getElementById('version-status').innerText,error:document.getElementById('app-status-error').innerText,action:document.getElementById('download-update').innerText,actionVisible:!document.getElementById('download-update').hidden};
   });samples.push({t:now(),name,...value});
   if(evidence&&name!=='poll'){await mkdir(evidence,{recursive:true});await page.screenshot({path:join(evidence,'published-'+name+'.jpg'),type:'jpeg',quality:80});}
   return value;
 };
 const wait=async pred=>{const end=Date.now()+45000;while(Date.now()<end){const s=await sample('poll');if(pred(s))return s;await new Promise(r=>setTimeout(r,500));}throw Error(JSON.stringify(samples.at(-1)));};
 t.after(async()=>{
   if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,'published-upgrade.json'),JSON.stringify({prior:{id:prior.id,commit:prior.commit},candidate:{id:candidate.id,commit:candidate.commit},browser:browser.version(),records,samples},null,2));}
   await context.close();await browser.close();for(const res of held)res.destroy();server.closeAllConnections();server.close();
 });
 await page.goto(base+'?download=1#lesson/first-value');await editor.waitFor();
 await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
 await id('prediction').fill('Older published learner prediction kept');await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).waitFor();
 const paths=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name));
 const pin=base+'releases/'+prior.id+'/';allowed=new Set(['index.html',...paths.filter(u=>u.startsWith(pin)).map(u=>u.slice(pin.length).split(/[?#]/)[0])]);
 fault='prior-headers';await id('download-update').click();
 const b=await wait(s=>s.job?.state==='background'&&s.native);
 assert.equal(b.running,prior.id);assert.equal(b.hasNative,true);
 await sample('prior-native-stall');
 const stopped=await wait(s=>s.job?.state==='paused'&&s.actionVisible);
 assert.match(stopped.job.error,/No new download bytes/);await sample('prior-paused');
 fault='normal';await id('download-update').click(); // older UI remains Save offline copy
 await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});
 const saved=await sample('prior-ready');assert.equal(saved.selection.active,prior.id);
 publication=next;await id('app-status-details').locator('summary').click();await id('check-update').click();
 await id('version-status').filter({hasText:'Update available'}).waitFor();
 fault='update-body';await id('download-update').filter({hasText:'Update offline copy'}).click();
 const updating=await wait(s=>s.job?.release===candidate.id&&s.job?.state==='background'&&s.native);
 assert.equal(updating.selection.active,prior.id);
 const paused=await wait(s=>s.job?.release===candidate.id&&s.job?.state==='paused'&&s.actionVisible);
 assert.equal(paused.selection.active,prior.id);assert.notEqual(paused.selection.pending,candidate.id);
 await sample('update-paused');
 await id('app-status-close').click();await context.setOffline(true);await page.reload();await editor.waitFor();
 assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),prior.id);
 assert.equal(await id('prediction').inputValue(),'Older published learner prediction kept');
 await context.setOffline(false);fault='normal';await id('app-status-open').click();await id('app-status-details').locator('summary').click();await id('check-update').click();
 await id('download-update').filter({hasText:'Update offline copy'}).waitFor();await id('download-update').click();
 await id('restart-update').waitFor({state:'visible',timeout:90000});
 const pending=await sample('update-verified');assert.equal(pending.selection.active,prior.id);assert.equal(pending.selection.pending,candidate.id);assert.equal(pending.running,prior.id);
 await id('restart-update').click();
 await page.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id,candidate.id);await editor.waitFor();
 assert.equal(await id('prediction').inputValue(),'Older published learner prediction kept');
 await context.setOffline(true);await page.reload();await editor.waitFor();
 assert.equal(await id('prediction').inputValue(),'Older published learner prediction kept');
 await id('run').click();await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
 assert.equal(await id('run-output').textContent(),'out = [42.0]');
 await sample('candidate-offline-run');
});
