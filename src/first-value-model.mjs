import {variant} from './guided-experiments.mjs';

// Only attach source-dependent wording to complete, recognised programs.
export function firstValuePrograms(starter) {
  const programs = new Map();
  for (const host of [0, 5]) for (const store of [42, 73]) for (const printed of [false, true]) {
    const edits = [...(store === 73 ? ['write73'] : []), ...(printed ? ['originalHost'] : [])];
    let source = variant(starter, edits);
    if (host === 5) source = source.replace('np.zeros(1, dtype=np.float32)', 'np.array([5], dtype=np.float32)');
    programs.set(source, {host, store, printed, source});
  }
  return programs;
}

export function firstValuePrediction(program) {
  if (!program) return 'What do you expect your program to print? Follow your own print statements.';
  if (program.store === 42 && !program.printed && program.host === 0) {
    return 'In the starter, the host starts at 0 and the kernel stores 42. What will each array contain after copy-back: out_host, out and result? What would change if the kernel stored 73?';
  }
  return `In the open program, the host starts at ${program.host} and the kernel stores ${program.store}. What will out_host, out and result contain after copy-back? ${program.printed?'Predict both printed arrays in order: the copied result, then the original host array.':'Predict the printed result.'}`;
}

const launch = ['    kernel[1, 1](out)'];
export const firstValueStages = [
  {
    title:'Before execution', lines:[],
    what:'No line has run yet. The diagram shows the CPU and GPU with their compute and memory areas.',
    why:'The CPU runs the host program. The GPU runs the kernel when the host asks it to.',
  },
  {
    title:'Prepare the program', lines:['from numba_cuda_mlir import cuda', '@cuda.jit', 'def kernel(out):', 'def main():'],
    what:'Python imports CUDA and defines kernel() and main(). The @cuda.jit decorator tells Numba to compile kernel() for the GPU when it is needed.',
    why:'Python needs these definitions before it can call either function. The kernel body runs after a launch.',
  },
  {
    title:'Start the host program', lines:['if __name__ == "__main__":', '    actual = main()', '    import numpy as np', '    from numba_cuda_mlir import cuda'],
    what:'Python runs main() on the CPU. NumPy supplies the array operations used by the host.',
    why:'main() coordinates the data, the launch and the result.',
  },
  {
    title:'Create the host array', lines:['    out_host = np.zeros(1, dtype=np.float32)'],
    what:'The CPU creates out_host with one zero. float32 stores each number in 32 bits.',
    why:'The kernel needs output storage. Here we start with a CPU array to give the GPU array an initial value. We could also allocate directly on the device.',
  },
  {
    title:'Create the device array', lines:['    out = cuda.to_device(out_host)'],
    what:'CUDA allocates a separate array, out, on the device and copies the zero into it.',
    why:'The GPU thread needs accessible storage for its write. The two arrays now hold equal values in separate allocations.',
  },
  {
    title:'Compile the kernel', lines:launch,
    what:'On the first launch for these argument types, the compiler translates the kernel into instructions for the GPU. In this course it emits PTX, which GPGPU-Sim executes.',
    why:'The GPU needs instructions it can run. Python source describes the operation for the compiler.',
  },
  {
    title:'Load the compiled kernel', lines:launch,
    what:'The runtime makes the compiled kernel available for execution. The diagram shows the instructions as a logical object.',
    why:'The device needs access to the instructions as well as the data. A later launch can reuse the prepared kernel.',
  },
  {
    title:'Launch the kernel', lines:launch,
    what:'In kernel[1, 1](out), the first 1 gives the number of blocks. The second 1 gives the number of threads per block. The kernel receives out, the device array.',
    why:'The launch specifies the work. A block groups threads, and each thread runs the kernel using the supplied array.',
  },
  {
    title:'Execute the kernel', lines:['    out[0] = 42'],
    what:'The GPU thread writes 42 to element zero of out. The original CPU array still holds zero.',
    why:'The argument points to the device allocation. This assignment changes that allocation.',
  },
  {
    title:'Retrieve the result', lines:['    result = out.copy_to_host()'],
    what:'The copy waits for the GPU work and makes a new CPU array, result. Now out and result hold 42, and out_host still holds zero.',
    why:'The host needs a CPU copy to inspect the value with NumPy or pass it to other host code.',
  },
  {
    title:'Inspect the result', lines:['    print("out =", result.tolist())', '    return result'],
    what:'main() prints a list made from result, then returns that array. The output label out refers here to the copied value.',
    why:'Printing lets you check what came back. The GPU store already finished when the value was copied.',
  },
];

export function firstValueStep(program, index) {
  const {host, store} = program;
  return {
    host: index >= 3 ? host : null,
    device: index >= 4 ? index >= 8 ? store : host : null,
    result: index >= 9 ? store : null,
    compiled: index >= 5 && index <= 8,
    loaded: index >= 6 && index <= 8,
    thread: index === 7 || index === 8,
  };
}
