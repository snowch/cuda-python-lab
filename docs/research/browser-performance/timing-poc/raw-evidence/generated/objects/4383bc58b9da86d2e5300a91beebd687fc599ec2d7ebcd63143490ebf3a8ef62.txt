// Disposable classic Worker. A fresh module is required for every grid.
self.onmessage=async ({data})=>{
  const {id,caseName,regs,threads,cancel}=data, logs=[];
  let chars=0,paused=false;
  const emit=line=>{
    line=String(line);chars+=line.length+1;
    if(chars>4_000_000)throw Error("research stdout/stderr cap");
    logs.push(line);
    // Artificial bounded pause at an actual timing-loop progress checkpoint.
    // Only the cancellation run uses it; never include in performance samples.
    if(cancel&&!paused&&/^GATE3_PROGRESS ticks=1000\b/.test(line)){
      paused=true;
      self.postMessage({id,type:"cancel-point",logs:logs.join("\n")+"\n"});
      const until=performance.now()+2000;
      while(performance.now()<until){}
    }
  };
  try{
    const start=performance.now();
    importScripts("run-ptx.js");
    const imported=performance.now();
    if(typeof self.createPtxSimulator!=="function")throw Error("missing worker factory");
    const m=await self.createPtxSimulator({noInitialRun:true,print:emit,printErr:emit,
      locateFile:path=>new URL(path,self.location.href).href});
    const initialized=performance.now(),heap=()=>m.HEAPU8?.buffer?.byteLength??null,heapBefore=heap();
    const rc=m.callMain([String(regs),caseName,String(threads)]);
    const finished=performance.now();
    if(typeof rc==="number"&&rc!==0)throw Error("callMain exit "+rc);
    self.postMessage({id,type:"complete",logs:logs.join("\n")+"\n",
      import_ms:imported-start,factory_ms:initialized-imported,init_ms:initialized-start,
      execution_ms:finished-initialized,heap_before_bytes:heapBefore,heap_after_bytes:heap(),rc:rc??null,
      resources:performance.getEntriesByType("resource").map(e=>e.toJSON())});
  }catch(e){self.postMessage({id,type:"error",error:String(e?.stack??e),logs:logs.join("\n")+"\n"});}
};
