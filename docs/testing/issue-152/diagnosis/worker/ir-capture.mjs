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
 if(url.pathname==='/__diag_worker.mjs'){res.writeHead(200,{'Content-Type':'application/javascript'});res.end(await readFile(ev+'/diagnostic-worker.mjs'));return;}
 if(url.pathname==='/__probe'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<html><body>Exact-release isolated worker probes (not course UI)</body></html>');return;}
 const filename=path.join(root,decodeURIComponent(url.pathname));try{const bytes=await readFile(filename);res.writeHead(200,{'Content-Type':types[path.extname(filename)]??'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}catch(e){res.writeHead(404);res.end(String(e));}
});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try {
 const page=await browser.newPage();const errors=[],external=[];page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(!r.url().startsWith(origin))external.push(r.url());});await page.goto(origin+'/__probe');

 await page.evaluate(()=>{window.diagWorker=new Worker('/__diag_worker.mjs',{type:'module'});});
 console.log(JSON.stringify({date:new Date().toISOString(),browser:browser.version(),root,origin,node:process.version,diagnostic:'capture real host launch request but deliberately stop before simulator; then call original lower_kernel and compile() on exact request. No output qualified here.'}));
 for(const f of process.argv.slice(2)){
  const source=await readFile(f,'utf8'),filename=path.basename(f),sha=createHash('sha256').update(source).digest('hex');
  const record=await page.evaluate(({source,filename})=>new Promise((resolve,reject)=>{
   const w=window.diagWorker; const timer=setTimeout(()=>reject(Error('60s diagnostic timeout')),60000);
   w.addEventListener('message',e=>{clearTimeout(timer);resolve(e.data);},{once:true});
   w.postMessage({source,filename});
  }),{source,filename});
  if(record.diagnosticError)throw Error(record.diagnosticError+' '+record.stack);
  const stem=path.basename(path.dirname(f))+'-'+filename;
  await writeFile(path.join(outdir,stem+'.json'),JSON.stringify({filename,sha,...record},null,2)+'\n');
  if(record.ir)await writeFile(path.join(outdir,stem+'.ll'),record.ir);
  if(record.ptx)await writeFile(path.join(outdir,stem+'.ptx'),record.ptx);
  console.log(JSON.stringify({stem,sha,signature:record.request?.signature,entryArgs:record.request?.args,lowered:record.ir?.length,ptx:record.ptx?.length,compileError:record.compileError}));
 }
 console.log(JSON.stringify({errors,external}));if(errors.length||external.length)process.exitCode=1;
} finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
