import createModuleSimulator from "./runtime/gpgpu-sim.mjs";
import {normalizeDimensions,launchRecord,snapshotLaunches} from "./launch-observation.mjs";

const encode = (value) => new TextEncoder().encode(value + "\0");
const bufferLimit = 8 * 1024 * 1024;
const maxThreads = 4096;

const floatingImmediate = /(?<![\w%$])0(?:f([a-f0-9]{8})|d([a-f0-9]{16}))\b/gi;

export function compatiblePtx(ptx) {
  // This simulator links one module at a time and runs kernels serially.
  // Its PTX parser accepts legacy global declarations and atomic opcodes,
  // and preserves floating-point immediates when loaded as raw bits.
  return ptx.replace(/^\.common /gm, "")
    .replace(/\batom\.relaxed\.sys\./g, "atom.")
    .replace(/^([ \t]*)(?:(@!?%\w+)[ \t]+)?([a-z]\S*)[ \t]+([^;\n]+);/gm,
      (line, indent, predicate, opcode, operands) => {
        const setup = [];
        let index = 0;
        const values = operands.replace(floatingImmediate, (_, single, double) => {
          const register = "%lab_literal" + index++;
          if (single) {
            setup.push(".reg .b32 " + register + "; mov.b32 " + register + ", 0x" + single + ";");
          } else {
            setup.push(".reg .b64 " + register + "; .reg .b32 " + register + "_low, " + register + "_high;",
              "mov.b32 " + register + "_low, 0x" + double.slice(8) + ";",
              "mov.b32 " + register + "_high, 0x" + double.slice(0, 8) + ";",
              "mov.b64 " + register + ", {" + register + "_low, " + register + "_high};");
          }
          return register;
        });
        return setup.length ? indent + "{ " + setup.join("\n") + "\n" + indent
          + (predicate ? predicate + " " : "") + opcode + " " + values + "; }" : line;
      });
}

export function openDevice(wasmModule, compile, status, createSimulator=createModuleSimulator, execution=null) {
  const mark=(kind,fields)=>execution?.mark(kind,fields);
  const span=(kind,fields,fn)=>execution?execution.span(kind,fields,fn):fn();
  const trace = [];
  function log(line) {
    trace.push(line);
    if (trace.length > 12) trace.shift();
  }
  const buffers = [];
  const compiled = new Map();
  const ptxModules = [];
  let bytesAllocated = 0;
  const launches = [];
  let activePtx, launchAttempts=0, compileAttempts=0;
  let module;

  function temporary(bytes, use) {
    const pointer = module._malloc(Math.max(1, bytes.length));
    if (!pointer) throw new Error("GPGPU-Sim could not allocate temporary storage.");
    try {
      module.HEAPU8.set(bytes, pointer);
      return use(pointer);
    } finally {
      module._free(pointer);
    }
  }

  function address(buffer) {
    const id=buffer.id;
    if (buffer.pointer === undefined) {
      buffer.pointer = span("allocateSim",{buffer:id,bytes:Math.max(1,buffer.data.length)},()=>{
        const pointer=module._allocate_buffer(Math.max(1,buffer.data.length)) >>> 0;
        if(!pointer)throw new Error("Device allocation failed.");
        return pointer;
      });
      if (buffer.data.length) temporary(buffer.data, (pointer) =>
        span("uploadSim",{buffer:id,bytes:buffer.data.length},()=>module._upload_buffer(buffer.pointer, pointer, buffer.data.length)));
    }
    return buffer.pointer;
  }

  function readBack(buffer) {
    if (buffer.pointer && buffer.data.length) temporary(buffer.data, (pointer) => {
      span("downloadSim",{buffer:buffer.id,bytes:buffer.data.length},()=>module._download_buffer(pointer, buffer.pointer, buffer.data.length));
      buffer.data.set(module.HEAPU8.subarray(pointer, pointer + buffer.data.length));
    });
  }

  function linked(request) {
    const key = JSON.stringify(request);
    if (!compiled.has(key)) {
      status("Compiling CUDA with Numba…");
      const compileId=++compileAttempts;
      compiled.set(key, {...span("compile",{compileId},()=>compile(request)),compileId});
    } else mark("compileReuse",{compileId:compiled.get(key).compileId});
    const { ptx, entry, compileId } = compiled.get(key);
    if (ptx !== activePtx) {
      status("Loading PTX into GPGPU-Sim…");
      for (const buffer of buffers) {
        readBack(buffer);
        buffer.pointer = undefined;
      }
      trace.length = 0;
      activePtx = undefined;
      span("load",{compileId},()=>{
        module = createSimulator({ wasmModule, print: log, printErr: log });
        if (temporary(encode(compatiblePtx(ptx)), (pointer) => module._load_module(pointer))) {
          throw new Error("GPGPU-Sim rejected the compiled PTX.");
        }
      });
      activePtx = ptx;
      if (!ptxModules.includes(ptx)) ptxModules.push(ptx);
    }
    return {entry,compileId};
  }

  function argumentsPacket(args) {
    const count = args.length;
    const packet = new Uint8Array(Math.max(16, 16 * count));
    const view = new DataView(packet.buffer);
    let offset = 0;
    let i = 0;
    function add(value, bytes = 8) {
      offset = Math.ceil(offset / bytes) * bytes;
      view.setBigUint64(i * 8, BigInt.asUintN(64, BigInt(value)), true);
      view.setUint32(count * 8 + i * 4, bytes, true);
      view.setUint32(count * 12 + i * 4, offset, true);
      offset += bytes;
      i++;
    }
    for (const arg of args) add(arg.value, arg.bytes);
    return packet;
  }

  return {
    allocate(data, purpose="toDevice") {
      bytesAllocated += data.length;
      if (bytesAllocated > bufferLimit) throw new Error("Use at most 8 MiB of device arrays per browser run.");
      const id=buffers.length;
      buffers.push({ id, data: new Uint8Array(data) });
      mark(purpose==="allocate"?"allocate":"toDevice",{buffer:id,bytes:data.length});
      return buffers.length - 1;
    },
    byteLength(id) {
      if(!Number.isInteger(id)||!buffers[id])throw Error("Invalid device buffer.");
      return buffers[id].data.length;
    },
    upload(id, data) {
      const buffer = buffers[id];
      if (data.length !== buffer.data.length) throw new Error("The array sizes must match.");
      mark("uploadRequest",{buffer:id,bytes:data.length});
      buffer.data.set(data);
      if (buffer.pointer && data.length) temporary(data, (pointer) =>
        span("uploadSim",{buffer:id,bytes:data.length},()=>module._upload_buffer(buffer.pointer, pointer, data.length)));
    },
    read(id) {
      const buffer = buffers[id];
      mark("readRequest",{buffer:id,bytes:buffer.data.length});
      readBack(buffer);
      return buffer.data.slice();
    },
    launch(json) {
      const { source, kernel, signature, args, grid:requestedGrid, block:requestedBlock } = JSON.parse(json);
      const grid = normalizeDimensions(requestedGrid), block = normalizeDimensions(requestedBlock);
      const product = (values) => values.reduce((n, part) => n * part, 1);
      if (product(block) > 1024 || product(grid) * product(block) > maxThreads) {
        throw new Error("Launch up to 1,024 threads per block and 4,096 threads per browser launch.");
      }
      const record = launchRecord(launches.length+1,kernel,grid,block);
      try {
        const {entry,compileId} = linked({ source, kernel, signature });
        const slots = args.flatMap((arg) => arg.buffer === undefined ? [arg] : [
          { value: 0 }, { value: 0 }, { value: arg.elements }, { value: arg.itemsize },
          { value: address(buffers[arg.buffer]) }, ...arg.shape.map((value) => ({ value })),
          ...arg.strides.map((value) => ({ value })),
        ]);
        const count = slots.length;
        const packet = argumentsPacket(slots);
        status("Running PTX in GPGPU-Sim…");
        temporary(encode(entry), (label) => temporary(packet, (pointer) =>
          span("launch",{launch:++launchAttempts,compileId,grid,block},()=>{
            if(module._launch_kernel(label, pointer, pointer + 8 * count, pointer + 12 * count, count, ...grid, ...block))
              throw new Error("GPGPU-Sim could not launch this kernel.");
          })));
        launches.push(record);
        return record;
      } catch (error) {
        if (!(error instanceof WebAssembly.RuntimeError)) throw error;
        const report = trace.filter((line) => line.trim()).slice(-6).join("\n").slice(0, 1800);
        throw new Error(`GPGPU-Sim could not execute this PTX.\n${report}`, { cause: error });
      }
    },
    memoryBuffer() { return module?.HEAPU8?.buffer; },
    dispose() {
      module = undefined;
      buffers.length = 0; compiled.clear(); ptxModules.length = 0;
    },
    report() {
      return { ptx: ptxModules.join("\n"), launched:launches.length, launchReport:snapshotLaunches(launches) };
    },
  };
}
