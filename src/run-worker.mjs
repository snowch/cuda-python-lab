import { loadPyodide } from "./runtime/pyodide.mjs";
import { workerTrace } from "./execution-trace.mjs";
import { openDevice } from "./gpgpu-device.mjs";
import { fetchAsset, loadCompiler } from "./wasm-compiler.mjs";

let runtime, activeRuntime, device, pythonRuntime, activePython, cpuRuntime;
function getPython(){return pythonRuntime ??= loadPyodide({indexURL:new URL("./runtime/",import.meta.url).href}).then(p=>activePython=p).catch(e=>{pythonRuntime=undefined;throw e;});}
function memoryBytes() {
  if (!activePython) return null;
  const buffers = [activePython._module?.HEAPU8?.buffer];
  if(activeRuntime)buffers.push(activeRuntime.compile.memoryBuffer());
  if (buffers.some(buffer => !buffer)) return null;
  if (device?.memoryBuffer()) buffers.push(device.memoryBuffer());
  return [...new Set(buffers)].reduce((bytes, buffer) => bytes + buffer.byteLength, 0);
}
const status = stage => postMessage({stage, phase: stage.startsWith('Loading Python') ? 'starting' : stage.startsWith('Running') ? 'running' : 'compiling', wasmBytes:memoryBytes()});
async function initialise() {
  const [[compile, python], host, wasmModule] = await Promise.all([
    getPython().then(async python => {await python.loadPackage("numpy");return [await loadCompiler(python),python];}),
    fetchAsset("./runner_host.py").then(response => response.text()),
    fetchAsset("./runtime/gpgpu-sim.wasm").then(async response => WebAssembly.compile(await response.arrayBuffer())),
  ]);
  return { execute: python.runPython(host + "\nrun_program"), compile, python, wasmModule };
}
async function initialiseCPU(){
  const [python,host]=await Promise.all([getPython(),fetchAsset("./cpu-runner.py").then(r=>r.text())]);
  return {python,execute:python.runPython(host+"\nrun_cpu_program")};
}
self.onmessage = async ({data:{type,source,filename,runId,traceOriginUs,mode}}) => {
  const execution=workerTrace(type==="prepare"?undefined:runId,traceOriginUs,reply=>postMessage(reply));
  try {
    if(mode==="python"){
      status(cpuRuntime?"Preparing the Python program…":"Loading Python…");
      const cpu=await (cpuRuntime??=initialiseCPU().catch(error=>{cpuRuntime=undefined;const failure=new Error(String(error.message??error));failure.runtimeLoad=true;throw failure;}));
      if(type==="prepare"){postMessage({prepared:true,wasmBytes:memoryBytes()});return;}
      status("Running Python on the CPU…");
      const result=JSON.parse(cpu.execute(source,filename));
      cpu.python.runPython('import gc\ngc.collect()');
      postMessage({...result,runId,launched:false,programError:Boolean(result.error),wasmBytes:memoryBytes()});
      return;
    }
    status(runtime ? "Preparing the CUDA program…" : "Loading Python, the compiler, and GPGPU-Sim…");
    if(runtime){execution.mark("runtimeReuse");activeRuntime=await runtime;}
    else activeRuntime=await execution.spanAsync("runtimeLoad",()=>runtime ??= initialise().catch(error => {runtime=undefined;const failure=new Error(String(error.message??error));failure.runtimeLoad=true;throw failure;}));
    if (type === 'prepare') { postMessage({prepared:true,wasmBytes:memoryBytes()});return; }
    const {execute,compile,python,wasmModule} = activeRuntime;
    device = openDevice(wasmModule, compile, status,undefined,execution);
    const result = JSON.parse(execute(source, filename, device));
    const {launchReport,...report} = device.report();
    device.dispose();device=undefined;
    // Release Python references to the finished program; the toolchain stays ready.
    python.runPython('import gc\ngc.collect()');
    execution.mark("finish",{outcome:result.error?"failed":"ok"});
    postMessage({...result,...report,runId,traceSummary:execution.summary(),...(result.error?{}:{launchReport}),programError:Boolean(result.error),wasmBytes:memoryBytes()});
  } catch(error) {
    device?.dispose();device=undefined;
    execution.mark("finish",{outcome:"failed"});
    postMessage({error:error.message,runId,traceSummary:execution.summary(),runtimeLoad:Boolean(error.runtimeLoad),wasmBytes:memoryBytes()});
  }
};
