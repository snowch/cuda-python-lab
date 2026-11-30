// Actual Chromium Worker experiment; no native/Node simulator reruns.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const http=require("node:http"),zlib=require("node:zlib"),os=require("node:os");
const {performance}=require("node:perf_hooks");
const [evidence,toolRoot,executable]=process.argv.slice(2);
const {chromium}=require(require.resolve("playwright-core",{paths:[toolRoot]}));
const write=(name,data)=>fs.writeFileSync(path.join(evidence,name),JSON.stringify(data,null,2)+"\n");
const raw=name=>fs.readFileSync(path.join(evidence,name));
const input=raw("input-u32le.bin");
assert.equal(input.length,3072*4);
const regs=Object.fromEntries(raw("resources.txt").toString().split("\n").flatMap(l=>{
  const m=l.match(/^(contiguous|strided) regs=(\d+)$/);return m?[[m[1],Number(m[2])]]:[];
}));
assert.ok(regs.contiguous>0&&regs.strided>0);
const requests=[],samples=[],results=[],routes=new Map();
function asset(url,body,type,compress,cache){
  routes.set(url,{body:compress?zlib.gzipSync(body):body,type,compress,cache});
}
asset("/",Buffer.from("<!doctype html><meta charset=utf-8><title>Gate 4 research</title><p>Disposable timing Worker test</p>"),"text/html",false,false);
asset("/gate4-worker.js",raw("gate4-worker.js"),"text/javascript",true,true);
asset("/run-ptx.js",raw("gate4-assets/run-ptx.js"),"text/javascript",true,true);
asset("/run-ptx.wasm",raw("gate4-assets/run-ptx.wasm"),"application/wasm",true,true);
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost").pathname,a=routes.get(url);
  if(!a){res.writeHead(404);res.end();requests.push({url,status:404,body_bytes:0});return;}
  const headers={"Content-Type":a.type,"Content-Length":a.body.length,
    "Cache-Control":a.cache?"public, max-age=3600":"no-store"};
  if(a.compress)headers["Content-Encoding"]="gzip";
  res.writeHead(200,headers);res.end(a.body);
  requests.push({time_ms:performance.now(),url,status:200,body_bytes:a.body.length,encoding:a.compress?"gzip":"identity"});
});
function parse(log,caseName,threads){
  function one(re){const matches=[...log.matchAll(re)];assert.equal(matches.length,1,"one occurrence of "+re);return matches[0];}
  assert.equal(one(/^GATE3_CASE (\w+)$/gm)[1],caseName);
  assert.equal(Number(one(/^GATE4_THREADS (\d+)$/gm)[1]),threads);
  const [uid,done,cycles,ticks]=one(/^GATE3_COMPLETION expected_uid=(\d+) actual_uid=(\d+) cycles=(\d+) ticks=(\d+)$/gm).slice(1).map(Number);
  assert.equal(uid,1);assert.equal(done,uid);assert.ok(cycles>0&&ticks>0&&ticks<=100000);
  one(/^GATE3_PASS$/gm);assert.ok(!/GATE3_FAIL|Performing Functional Simulation/.test(log));
  const outputs=one(/^GATE3_OUTPUT((?: \d+)+)$/gm)[1].trim().split(/\s+/).map(Number);
  const stride=caseName==="contiguous"?1:32;
  const expected=Array.from({length:threads},(_,i)=>input.readUInt32LE(i*stride*4)+input.readUInt32LE((2048+i*stride)*4));
  assert.deepEqual(outputs,expected);
  const fields=["gpu_sim_cycle","gpu_sim_insn","gpgpu_n_mem_read_global","gpgpu_n_mem_write_global","L2_total_cache_accesses","L2_total_cache_misses","gpgpu_n_stall_shd_mem"];
  const counters=Object.fromEntries(fields.map(k=>[k,Number(one(new RegExp("^"+k+"\\s*=\\s*(\\d+)\\s*$","gm"))[1])]));
  assert.equal(counters.gpu_sim_cycle,cycles);assert.ok(counters.gpu_sim_insn>0);
  if(threads===32){
    const expected=caseName==="contiguous"?[5804,576,8,4,12,12,0]:[5856,576,64,4,68,68,62];
    assert.deepEqual(fields.map(k=>counters[k]),expected);
  }
  return {uid,cycles,ticks,counters,outputs};
}
(async()=>{
 let browser,timer,session,busy=false;
 async function sample(label){
   if(!session||busy)return;busy=true;
   try{
     const p=await session.send("SystemInfo.getProcessInfo");
     const processes=p.processInfo.map(x=>{
       let rss_kib=null;
       try{const m=fs.readFileSync("/proc/"+x.id+"/status","utf8").match(/^VmRSS:\s+(\d+)\s+kB/m);if(m)rss_kib=Number(m[1]);}catch{}
       return {pid:x.id,type:x.type,rss_kib};
     });
     samples.push({label,time_ms:performance.now(),processes,
       aggregate_rss_kib:processes.every(x=>x.rss_kib!==null)?processes.reduce((s,x)=>s+x.rss_kib,0):null});
   }catch(e){samples.push({label,time_ms:performance.now(),error:String(e)});}
   finally{busy=false;}
 }
 try{
   await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
   const origin="http://127.0.0.1:"+server.address().port;
   browser=await chromium.launch({executablePath:executable,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
   const context=await browser.newContext(),page=await context.newPage();
   await page.goto(origin);
   write("gate4-platform.json",{chrome:browser.version(),executable,node:process.version,os:os.release(),arch:os.arch(),cpus:os.cpus().length,total_memory_bytes:os.totalmem(),
     userAgent:await page.evaluate(()=>navigator.userAgent),
     memory_method:"CDP SystemInfo process ids, /proc VmRSS sampled ~100ms; aggregate includes shared pages and all Chromium processes. Not isolated worker RSS. Linear-memory buffer size is capacity, not resident bytes.",
     limits:{worker_timeout_ms:45000,linear_memory_cap_bytes:1073741824,stdout_chars:4000000}});
   try{session=await browser.newBrowserCDPSession();await sample("baseline");timer=setInterval(()=>void sample("periodic"),100);}catch(e){samples.push({error:String(e)});}
   async function run(caseName,threads,rep,cancel=false){
     const id=caseName+"-"+threads+"-"+rep+(cancel?"-cancel":""),reqStart=requests.length,started=performance.now();
     const result=await page.evaluate(({id,caseName,regs,threads,cancel})=>new Promise(resolve=>{
       const t0=performance.now();
       let worker,timer,abortTimer,settleTimer,beats=0,maxGap=0,last=t0,cancelled=false,stale=0,cancelData=null,beatsAtPoint=0;
       const heartbeat=setInterval(()=>{const n=performance.now();maxGap=Math.max(maxGap,n-last);last=n;beats++;},20);
       const finish=data=>{
         clearTimeout(timer);clearTimeout(abortTimer);clearTimeout(settleTimer);clearInterval(heartbeat);
         worker?.terminate();
         resolve({...data,worker_round_trip_ms:performance.now()-t0,heartbeat_count:beats,heartbeat_max_gap_ms:Math.max(maxGap,performance.now()-last)});
       };
       timer=setTimeout(()=>finish({type:"timeout",logs:cancelData?.logs??""}),45000);
       worker=new Worker("/gate4-worker.js");
       worker.onerror=e=>finish({type:"error",error:e.message,logs:cancelData?.logs??""});
       worker.onmessage=({data})=>{
         if(data.id!==id){finish({type:"error",error:"worker generation mismatch"});return;}
         if(cancelled){stale++;return;}
         if(data.type==="cancel-point"&&cancel){
           cancelData=data;beatsAtPoint=beats;
           abortTimer=setTimeout(()=>{
             cancelled=true;worker.terminate();
             const cancellation_dispatch_ms=performance.now()-t0,beatsDuringPause=beats-beatsAtPoint;
             settleTimer=setTimeout(()=>finish({type:"cancelled",logs:cancelData.logs,cancellation_dispatch_ms,beats_during_pause:beatsDuringPause,stale_messages:stale}),200);
           },100);return;
         }
         finish(data);
       };
       worker.postMessage({id,caseName,regs,threads,cancel});
     }),{id,caseName,regs:regs[caseName],threads,cancel});
     fs.writeFileSync(path.join(evidence,"gate4-"+id+".log"),result.logs??"");
     const {logs,...metadata}=result;
     const row={id,caseName,threads,rep,cancel,...metadata,host_observed_ms:performance.now()-started,requests:requests.slice(reqStart)};
     results.push(row);write("gate4-results.json",results);
     if(cancel){
       assert.equal(result.type,"cancelled");assert.ok(/GATE3_PROGRESS ticks=1000\b/.test(logs));assert.ok(!/GATE3_PASS/.test(logs));
       assert.ok(result.beats_during_pause>0,"main heartbeat during active-loop cancellation");assert.equal(result.stale_messages,0);
     }else{
       assert.equal(result.type,"complete",result.error??"worker did not complete");row.verified=parse(logs,caseName,threads);
     }
     write("gate4-results.json",results);
     console.log(JSON.stringify({id,type:result.type,init_ms:result.init_ms,execution_ms:result.execution_ms,cycles:row.verified?.cycles,verified_outputs:row.verified?.outputs.length,heartbeat_max_gap_ms:result.heartbeat_max_gap_ms,heap_after_bytes:result.heap_after_bytes}));
   }
   for(const name of ["contiguous","strided"])for(let rep=1;rep<=3;rep++)await run(name,32,rep);
   for(let rep=1;rep<=3;rep++)await run("contiguous",128,rep);
   await run("contiguous",32,4,true);
   await run("contiguous",32,5);
   await sample("after-recovery");
   write("gate4-verification.json",{completed:results.filter(x=>x.verified).length,cancelled:results.filter(x=>x.type==="cancelled").length,
     verified_outputs:results.reduce((s,x)=>s+(x.verified?.outputs.length??0),0),status:"PASS"});
 }catch(e){write("gate4-error.json",{error:String(e?.stack??e)});throw e;}
 finally{
   clearInterval(timer);
   write("gate4-http.json",requests);write("gate4-memory-samples.json",samples);write("gate4-results.json",results);
   if(browser)await browser.close();
   server.closeAllConnections();server.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
