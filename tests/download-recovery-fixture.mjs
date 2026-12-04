import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const root=fileURLToPath(new URL('../dist/',import.meta.url));
const evidence=process.env.CUDA139_EVIDENCE;
const mime={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',wasm:'application/wasm',mp4:'video/mp4',webp:'image/webp',vtt:'text/vtt'};
export const target='media/coalescing/walkthrough.mp4';
export const release=JSON.parse(await readFile(join(root,'release.json'),'utf8'));
export const prefix='releases/'+release.id+'/';
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function setup(t,name,{native=false,suppressProgress=false}={}){
  const records=[],states=[],start=Date.now(),now=()=>Date.now()-start,held=new Set();
  let fault='normal',allowed=new Set(),armed=false;
  const server=createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname.replace(/^\/cuda-python-lab\//,'')||'index.html';
    if(path.includes('..')){res.writeHead(400).end();return;}
    let data;try{data=await readFile(join(root,path));}catch{res.writeHead(404).end();records.push({t:now(),path,status:404});return;}
    const contentType=mime[path.split('.').at(-1)]||'application/octet-stream';
    const active=armed&&(fault==='missing-headers'?path.startsWith(prefix)&&!path.endsWith('release.json')&&!allowed.has(path.slice(prefix.length)):path===prefix+target)&&fault!=='normal';
    records.push({t:now(),path,bytes:data.length,fault:active?fault:null,event:'request'});
    if(active&&(fault==='headers'||fault==='missing-headers')){
      held.add(res);res.on('close',()=>{held.delete(res);records.push({t:now(),path,event:'header-connection-closed'});});return;
    }
    if(active&&fault==='hash'){data=Buffer.from(data);data[0]^=1;}
    res.writeHead(200,{'Content-Type':contentType,'Content-Length':data.length,'Cache-Control':'no-store'});
    if(!active||fault==='hash'){res.end(data);return;}
    res.flushHeaders();
    let sent=0;
    const emit=()=>{if(res.destroyed||res.writableEnded)return;
      const end=Math.min(sent+65536,data.length);res.write(data.subarray(sent,end));sent=end;
      records.push({t:now(),path,event:'bytes',sent});if(sent===data.length)res.end();
    };
    emit();
    if(fault==='disconnect'){res.destroy();return;}
    if(fault==='body'){held.add(res);res.on('close',()=>{held.delete(res);records.push({t:now(),path,event:'body-connection-closed',sent});});return;}
    const interval=setInterval(()=>{emit();if(res.destroyed||res.writableEnded)clearInterval(interval);},1000);
    res.on('close',()=>{clearInterval(interval);records.push({t:now(),path,event:'slow-connection-closed',sent});});
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const baseURL='http://127.0.0.1:'+server.address().port+'/cuda-python-lab/';
  const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const browser=await chromium.launch({executablePath,channel:executablePath?undefined:'chromium',args:native?[]:['--disable-blink-features=BackgroundFetch']});
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
  await context.addInitScript(()=>{
    localStorage.setItem('cuda-python-lab:code-runner-intro:3','1');
  });
  if(suppressProgress)await context.addInitScript(()=>{
    // Controlled suppression of page progress listeners, not a fake native registration.
    const p=globalThis.BackgroundFetchRegistration?.prototype;
    if(p){const add=p.addEventListener;p.addEventListener=function(type,...args){if(type!=='progress')return add.call(this,type,...args);};}
  });
  t.diagnostic('Chromium '+browser.version());
  let page=await context.newPage();
  const id=n=>page.locator('#'+n);
  const capture=async label=>{
    if(evidence){await mkdir(evidence,{recursive:true});await page.screenshot({path:join(evidence,name+'-'+label+'.jpg'),type:'jpeg',quality:80});}
  };
  const state=async sample=>{
    const row=await page.evaluate(async()=>{
      const meta=(await caches.keys()).find(n=>n.endsWith('status-v1'));
      const cache=meta?await caches.open(meta):null;
      const read=async key=>{const item=await cache?.match(new URL('/cuda-python-lab/'+key,location.origin));return item?item.json():null;};
      const job=await read('__download_request_v1__'),selection=await read('__app_status_state__');
      const saved=job?await caches.open('cuda-python-lab:'+location.origin+'/cuda-python-lab/:release-'+job.release):null;
      const reg=await navigator.serviceWorker.getRegistration();let nativeState=null;
      if(job&&reg?.backgroundFetch){try{const n=await reg.backgroundFetch.get(job.id);if(n)nativeState={downloaded:n.downloaded,result:n.result,failureReason:n.failureReason,downloadTotal:n.downloadTotal};}catch(e){nativeState={error:String(e)};}}
      const el=id=>document.getElementById(id);
      return {status:el('version-status')?.innerText,progress:el('progress-text')?.innerText,label:el('download-progress-label')?.innerText,
        bar:el('asset-progress')?.value,reason:el('app-status-error')?.innerText,action:el('download-update')?.innerText,actionVisible:!el('download-update')?.hidden,
        actionDisabled:el('download-update')?.disabled,job,selection,cacheCount:saved?(await saved.keys()).length:0,nativeState,hasNative:!!reg?.backgroundFetch,
        release:document.querySelector('meta[name="gpu-release"]')?.content,online:navigator.onLine};
    });
    states.push({t:now(),sample,...row});return row;
  };
  const waitState=async(pred,timeout=45000)=>{
    const until=Date.now()+timeout;
    while(Date.now()<until){const s=await state('poll');if(pred(s))return s;await pause(500);}
    throw Error('State did not arrive: '+JSON.stringify(states.at(-1)));
  };
  const ready=()=>page.getByRole('textbox',{name:'Python program source'}).waitFor();
  const open=async()=>{
    await page.goto(baseURL+'?download=1#lesson/first-value');await ready();
    await id('app-status-dialog').waitFor({state:'visible'});
  };
  const startDownload=async mode=>{
    await open();await id('app-status-close').click();
    await id('prediction').fill('Saved learner work '+name);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    await id('app-status-open').click();
    await id('download-update').filter({hasText:'Save offline copy'}).waitFor({timeout:20000});
    const initial=await state('before');
    const paths=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name));
    allowed=new Set(['index.html',...paths.filter(u=>u.startsWith(baseURL+prefix)).map(u=>u.slice((baseURL+prefix).length).split(/[?#]/)[0])]);
    fault=mode;armed=true;
    await id('download-update').click();return initial;
  };
  const normal=()=>{fault='normal';};
  const resume=async()=>{
    await id('download-update').filter({hasText:'Resume download in this tab'}).waitFor({state:'visible'});
    await id('download-update').click();
  };
  const finish=async()=>{
    await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});
    const final=await state('complete');
    assert.equal(final.job.state,'ready');assert.equal(final.job.bytes,release.bytes);
    assert.equal(final.cacheCount,release.files.length+1);
    await page.waitForFunction(()=>document.querySelector('#app-status-open .lab-header-badge')?.dataset.badge==='saved');
    await capture('ready');
    await id('app-status-close').click();await context.setOffline(true);await page.reload();await ready();
    assert.equal(await id('prediction').inputValue(),'Saved learner work '+name);
    await page.waitForFunction(()=>document.querySelector('#app-status-open .lab-header-badge')?.dataset.badge==='saved');
    if(process.env.CUDA174_EVIDENCE)await page.locator('header').first().screenshot({path:join(process.env.CUDA174_EVIDENCE,name+'-verified-offline.png')});
    assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release.id);
    states.push({t:now(),sample:'offline-reload',prediction:await id('prediction').inputValue(),release:release.id});
  };
  const rpc=(type,data={},from=page)=>from.evaluate(async({type,data})=>{
    const registration=await navigator.serviceWorker.ready,worker=registration.active;
    return new Promise((resolve,reject)=>{const ch=new MessageChannel();const timer=setTimeout(()=>reject(Error('RPC timeout')),20000);
      ch.port1.onmessage=({data})=>{if(data.progress)return;clearTimeout(timer);ch.port1.close();data.error?reject(Error(data.error)):resolve(data.result);};
      worker.postMessage({type,running:document.querySelector('meta[name="gpu-release"]').content,...data},[ch.port2]);
    });
  },{type,data});
  t.after(async()=>{
    if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,name+'.json'),JSON.stringify({browser:browser.version(),release:{id:release.id,commit:release.commit,bytes:release.bytes},records,states},null,2));}
    await context.close();await browser.close();for(const res of held)res.destroy();server.closeAllConnections();server.close();
  });
  return {get page(){return page;},id,context,URL:baseURL,records,states,state,waitState,capture,startDownload,normal,resume,finish,rpc,setFault(next){fault=next;},
    async reopen(){await page.close();page=await context.newPage();await open();}};
}
