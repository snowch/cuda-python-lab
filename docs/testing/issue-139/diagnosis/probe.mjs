import {chromium} from '/workspace/cuda-90/node_modules/playwright-core/index.mjs';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const out='/tmp/139-diag';
const root='/tmp/138-published';
const release=JSON.parse(await readFile(join(root,'release.json')));
const target='media/coalescing/walkthrough.mp4';
const mime={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',wasm:'application/wasm',mp4:'video/mp4',webp:'image/webp',vtt:'text/vtt'};
let fault=process.argv[2]||'slow',native=process.argv[3]==='native';
const requests=[],states=[],events=[],begin=Date.now(),clock=()=>Date.now()-begin;
let targetRequests=0,armed=false,visited=new Set();
const server=createServer(async(req,res)=>{
 const uri=new URL(req.url,'http://localhost');
 const path=uri.pathname.replace(/^\/cuda-python-lab\//,'')||'index.html';
 if(path.includes('..')){res.writeHead(400).end();return;}
 let data;try{data=await readFile(join(root,path));}catch{res.writeHead(404).end();requests.push({t:clock(),path,status:404});return;}
 const contentType=mime[path.split('.').at(-1)]||'application/octet-stream';
 const record={t:clock(),path,bytes:data.length,status:200};requests.push(record);
 const isTarget=path.endsWith(target);
 if(isTarget)targetRequests++;
 // Only first full requests fault; after retry switch to normal.
 const missingOnly=fault==='missing-headers'&&armed&&path.startsWith('releases/'+release.id+'/')&&!path.endsWith('release.json')&&!visited.has(path.slice(('releases/'+release.id+'/').length));
 const controlled=(isTarget&&fault!=='normal')||(fault.startsWith('all-headers')&&armed&&path.startsWith('releases/'+release.id+'/')&&!path.endsWith('release.json'))||missingOnly;
 if(!controlled){res.writeHead(200,{'Content-Type':contentType,'Content-Length':data.length,'Cache-Control':'no-store'});res.end(data);return;}
 record.fault=fault;
 if(fault==='headers'||fault==='missing-headers'||fault.startsWith('all-headers')){
   req.on('close',()=>events.push({t:clock(),type:'headers-request-closed',path}));
   return;
 }
 res.writeHead(200,{'Content-Type':contentType,'Content-Length':data.length,'Cache-Control':'no-store'});res.flushHeaders();
 let bytes=0;
 const emit=()=>{if(res.destroyed||res.writableEnded)return;
  const end=Math.min(bytes+65536,data.length);
  res.write(data.subarray(bytes,end));bytes=end;events.push({t:clock(),type:'server-bytes',path,bytes});
  if(bytes===data.length)res.end();
 };
 if(fault==='body'){emit();req.on('close',()=>events.push({t:clock(),type:'body-request-closed',bytes}));return;}
 emit();const interval=setInterval(()=>{emit();if(res.destroyed||res.writableEnded)clearInterval(interval);},1000);
 res.on('close',()=>{clearInterval(interval);events.push({t:clock(),type:'slow-response-closed',bytes,complete:bytes===data.length});});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port+'/cuda-python-lab/';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:native?[]:['--disable-blink-features=BackgroundFetch']});
const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
const page=await context.newPage(),id=n=>page.locator('#'+n);
const initialFault=fault;
const name=initialFault+'-'+(native?'native':'foreground');
const record=async(label)=>{
 const state=await page.evaluate(async()=>{
  const meta=(await caches.keys()).find(n=>n.endsWith('status-v1'));let job=null,cacheKeys=[];
  if(meta){const cache=await caches.open(meta);const url=location.origin+'/cuda-python-lab/__download_request_v1__';const item=await cache.match(url);if(item)job=await item.json();}
  if(job){const key=(await caches.keys()).find(n=>n.endsWith('release-'+job.release));if(key){const c=await caches.open(key);cacheKeys=(await c.keys()).map(x=>x.url);}}
  const el=n=>document.getElementById(n);
  let nativeState=null;
  const reg=await navigator.serviceWorker.getRegistration();if(job&&reg?.backgroundFetch){try{const x=await reg.backgroundFetch.get(job.id);if(x)nativeState={downloaded:x.downloaded,downloadTotal:x.downloadTotal,result:x.result,failureReason:x.failureReason};}catch(e){nativeState={error:String(e)}}}
  return {status:el('version-status')?.innerText,label:el('download-progress-label')?.innerText,progress:el('progress-text')?.innerText,bar:el('asset-progress')?.value,total:el('asset-progress')?.max,notice:el('download-behaviour')?.innerText,error:el('app-status-error')?.innerText,downloadButtonVisible:!el('download-update')?.hidden,downloadButtonDisabled:el('download-update')?.disabled,job,cacheCount:cacheKeys.length,nativeState,backgroundFetch:!!reg?.backgroundFetch,online:navigator.onLine,visibility:document.visibilityState,release:document.querySelector('meta[name="gpu-release"]')?.content};
 });states.push({t:clock(),label,...state});return state;
};
try{
 await page.goto(origin+'?download=1#lesson/first-value');
 await page.getByRole('textbox',{name:'Python program source'}).waitFor();
 await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
 await id('prediction').fill('P0 diagnostic: saved work survives retry');await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 await id('app-status-open').click();
 await id('download-update').filter({hasText:'Save offline copy'}).waitFor({timeout:20000});
 if(initialFault==='all-headers-warm'){
  await page.waitForFunction(async()=>{
    const key=(await caches.keys()).find(n=>n.includes('release-'));return key&&(await (await caches.open(key)).keys()).length>=84;
  },null,{timeout:20000});
 }
 if(initialFault==='missing-headers'){
   const pins=await page.evaluate(()=>[...performance.getEntriesByType('resource')].map(e=>e.name));
   const prefix=origin+'releases/'+release.id+'/';
   visited=new Set(['index.html',...pins.filter(u=>u.startsWith(prefix)).map(u=>u.slice(prefix.length).split(/[?#]/)[0])]);
   events.push({t:clock(),type:'allowed-visited-paths',paths:[...visited]});
 }
 const initial=await record('before');
 armed=true;await id('download-update').click();
 // Sample real UI and persisted job for up to 42s; not an artificial job.
 for(let i=0;i<22;i++){await new Promise(r=>setTimeout(r,2000));const state=await record('during');
    if(state.error||state.status?.includes('paused')||state.status?.includes('ready to use offline'))break;
 }
 await page.screenshot({path:join(out,name+'-first-outcome.jpg'),type:'jpeg',quality:80});
 const failed=await record('first-outcome');
 fault='normal';
 // If it paused, use visible action; if UI still busy, close/reopen status then cancel and resume.
 if(!failed.status?.includes('ready to use offline')){
  if(await id('download-update').isVisible()&&await id('download-update').isEnabled()){await id('download-update').click();}
  else {
   await id('app-status-close').click();await id('app-status-open').click();await record('reopen');
   if(await id('download-update').isVisible()&&await id('download-update').isEnabled())await id('download-update').click();
   else if(await id('cancel-download').isVisible()){await id('cancel-download').click();await record('cancel');await id('download-update').filter({hasText:'Save offline copy'}).waitFor({timeout:20000});await id('download-update').click();}
  }
  await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});
 }
 await record('complete');await page.screenshot({path:join(out,name+'-complete.jpg'),type:'jpeg',quality:80});
 await id('app-status-close').click();await context.setOffline(true);await page.reload();await page.getByRole('textbox',{name:'Python program source'}).waitFor();
 const saved=await id('prediction').inputValue();if(saved!=='P0 diagnostic: saved work survives retry')throw Error('Lost prediction');
 events.push({t:clock(),type:'offline-reload',prediction:saved,release:await page.locator('meta[name="gpu-release"]').getAttribute('content')});
 console.log(name,'PASS diagnostic completion', 'native support',initial.backgroundFetch, 'target requests',targetRequests);
}catch(e){events.push({t:clock(),type:'failure',message:String(e)});await page.screenshot({path:join(out,name+'-failed.jpg')}).catch(()=>{});console.log(name,String(e));process.exitCode=1;}
finally{
 await writeFile(join(out,name+'.json'),JSON.stringify({release:{id:release.id,commit:release.commit,bytes:release.bytes},browser:browser.version(),native,initialFault,target,requests,states,events},null,2));
 await context.close();await browser.close();server.closeAllConnections();server.close();
}
