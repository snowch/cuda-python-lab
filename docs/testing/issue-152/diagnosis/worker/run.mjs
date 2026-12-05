import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { chromium } from '/workspace/cuda-python-lab/node_modules/playwright-core/index.mjs';
const root=process.env.RELEASE_DIR ?? '/workspace/119-publication/attempt-20261204T230138Z-14011/releases/e346e9ae9804c838af6b8c5019086084176e8d4992a5e9c5257dfb08521f10eb';
const ev='/workspace/sim152-evidence'; const outdir=process.env.RESULTS ?? ev+'/results';await mkdir(outdir,{recursive:true});
const types={'.mjs':'application/javascript','.js':'application/javascript','.wasm':'application/wasm','.json':'application/json','.html':'text/html','.py':'text/plain','.zip':'application/zip','.whl':'application/zip'};
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/__probe'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<html><body>Exact-release isolated worker probes (not course UI)</body></html>');return;}
 const filename=path.join(root,decodeURIComponent(url.pathname));try{const bytes=await readFile(filename);res.writeHead(200,{'Content-Type':types[path.extname(filename)]??'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}catch(e){res.writeHead(404);res.end(String(e));}
});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try {
 const page=await browser.newPage();const errors=[],external=[];page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(!r.url().startsWith(origin))external.push(r.url());});await page.goto(origin+'/__probe');
 await page.evaluate(()=>{window.probeWorker=new Worker('/run-worker.mjs',{type:'module'});window.probeWorkerErrors=[];window.probeWorker.addEventListener('error',e=>window.probeWorkerErrors.push(e.message));});
 console.log(JSON.stringify({date:new Date().toISOString(),browser:browser.version(),root,origin,node:process.version}));
 for(const f of process.argv.slice(2)){
  const source=await readFile(f,'utf8'),runId=randomUUID(),filename=path.basename(f),sha=createHash('sha256').update(source).digest('hex');
  const {result,stages,ms}=await page.evaluate(({source,filename,runId})=>new Promise((resolve,reject)=>{
   const w=window.probeWorker,stages=[],start=performance.now(); const timer=setTimeout(()=>{w.removeEventListener('message',listener);reject(new Error('worker exceeded 65sec'));},65000);
   function listener(e){const d=e.data;if(d.stage){stages.push(d);return;}if(d.runId===runId){clearTimeout(timer);w.removeEventListener('message',listener);resolve({result:d,stages,ms:performance.now()-start});}}
   w.addEventListener('message',listener);w.postMessage({type:'run',source,filename,runId});
  }),{source,filename,runId});const record={filename,sha,runId,result,stages,ms};
  await writeFile(path.join(outdir,filename+'.json'),JSON.stringify(record,null,2)+'\n'); if(result.ptx)await writeFile(path.join(outdir,filename+'.ptx'),result.ptx);
  console.log(JSON.stringify({filename,sha,runId,stdout:result.stdout,error:result.error,launched:result.launched,ptx:result.ptx?.length,ms:Math.round(ms),launchReport:result.launchReport}));
 }
 console.log(JSON.stringify({errors,external,workerErrors:await page.evaluate(()=>window.probeWorkerErrors)}));
 if(errors.length||external.length)process.exitCode=1;
} finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
