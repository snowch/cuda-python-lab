// One disposable Node process; browser-worker measurement is Gate 4.
const path=require("node:path");
(async()=>{
  const factory=require(path.resolve(process.argv[2]));
  const m=await factory({noInitialRun:true,print:console.log,printErr:console.error});
  const rc=m.callMain([process.argv[3]]);
  if (typeof rc==="number" && rc!==0) process.exitCode=rc;
})().catch(e=>{console.error(e);process.exitCode=1;});
