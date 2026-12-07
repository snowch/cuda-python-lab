import { loadPyodide } from "./runtime/pyodide.mjs";
import { workerTrace } from "./execution-trace.mjs";
import { createPeerTransport, defaultTransport, transportProfiles } from "./peer-transport.mjs";
import { snapshotLaunches } from "./launch-observation.mjs";
import { openDevice } from "./gpgpu-device.mjs";
import { fetchAsset, loadCompiler } from "./wasm-compiler.mjs";

let runtime, activeRuntime, devices=[], pythonRuntime, activePython, cpuRuntime;
function getPython(){return pythonRuntime ??= loadPyodide({indexURL:new URL("./runtime/",import.meta.url).href}).then(p=>activePython=p).catch(e=>{pythonRuntime=undefined;throw e;});}
function memoryBytes() {
  if (!activePython) return null;
  const buffers = [activePython._module?.HEAPU8?.buffer];
  if(activeRuntime)buffers.push(activeRuntime.compile.memoryBuffer());
  if (buffers.some(buffer => !buffer)) return null;
  for(const device of devices) if(device.memoryBuffer()) buffers.push(device.memoryBuffer());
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
self.onmessage = async ({data:{type,source,filename,runId,traceOriginUs,mode,transportProfile}}) => {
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
    const multi=mode==="multi-cuda", ordered=[];
    devices=Array.from({length:multi?2:1},()=>openDevice(wasmModule,compile,status,undefined,multi?null:execution));
    const bridges=multi?devices.map(device=>({
      ...device,
      launch(json){
        const record=device.launch(json);
        ordered.push({...record,ordinal:ordered.length+1});
      }
    })):devices;
    const profile=transportProfile??defaultTransport;
    if(multi&&!Object.hasOwn(transportProfiles,profile))throw Error("Unknown transport model.");
    const transport=multi?createPeerTransport(devices,transportProfiles[profile]):null;
    const result=JSON.parse(multi?execute(source,filename,...bridges,transport):execute(source,filename,...bridges));
    const transportReport=transport&&Object.hasOwn(transportProfiles,profile)?{profile,...transport.report()}:undefined;
    const reports=devices.map(device=>device.report());
    const launchReport=multi?snapshotLaunches(ordered):reports[0].launchReport;
    const report={ptx:reports.map(r=>r.ptx).filter(Boolean).join("\n"),launched:launchReport.launches.length};
    const memories=devices.map(device=>device.memoryBuffer());
    const deviceReport=multi?{launches:reports.map(r=>r.launched),
      independentMemory:memories.every(Boolean)&&new Set(memories).size===2}:undefined;
    devices.forEach(device=>device.dispose());devices=[];
    // Release Python references to the finished program; the toolchain stays ready.
    python.runPython('import gc\ngc.collect()');
    execution.mark("finish",{outcome:result.error?"failed":"ok"});
    postMessage({...result,...report,runId,traceSummary:execution.summary(),...(result.error?{}:{launchReport,...(deviceReport?{deviceReport}:{}),...(transportReport?{transportReport}:{})}),programError:Boolean(result.error),wasmBytes:memoryBytes()});
  } catch(error) {
    devices.forEach(device=>device.dispose());devices=[];
    execution.mark("finish",{outcome:"failed"});
    postMessage({error:error.message,runId,traceSummary:execution.summary(),runtimeLoad:Boolean(error.runtimeLoad),wasmBytes:memoryBytes()});
  }
};
