import {loadPyodide} from '/runtime/pyodide.mjs';
import {fetchAsset,loadCompiler} from '/wasm-compiler.mjs';
let diag;
self.onmessage=async({data:{source,filename}})=>{
 try{
 if(!diag){
  const py=await loadPyodide({indexURL:location.origin+'/runtime/',packages:['numpy']});
  const compiler=await loadCompiler(py),host=await fetchAsset('./runner_host.py').then(r=>r.text());
  diag={py,compiler,execute:py.runPython(host+'\nrun_program'),lower:py.runPython('lower_kernel')};
 }
 let request,handle=0;
 const bridge={allocate:()=>handle++,launch:j=>{request=JSON.parse(j);throw Error('DIAGNOSTIC ONLY: stop before actual launch');}};
 const intercepted=JSON.parse(diag.execute(source,filename,bridge));
 let ir,ptx,compileError;
 try{
   ir=diag.lower(JSON.stringify({source:request.source,kernel:request.kernel,signature:request.signature}));
   const compiled=diag.compiler({source:request.source,kernel:request.kernel,signature:request.signature});
   ptx=compiled.ptx;
 }catch(e){compileError=String(e);}
 postMessage({request,intercepted,ir,ptx,compileError});
 }catch(e){postMessage({diagnosticError:String(e),stack:e.stack});}
};
