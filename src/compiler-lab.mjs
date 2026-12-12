// Optional first-launch investigation: browser toolchain and native GPU path.
import {timelineMarkup} from './execution-timeline.mjs';
import { materialSymbol } from './material-symbols.mjs';
import {traceState} from './execution-trace.mjs';
import {programExcerpt} from './host-program.mjs';

const escapeCode=text=>text.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
export function browserCompilerProgram(starter) {
  const launch='    kernel[1, 1](out)';
  if(!starter.includes(launch))throw new Error('Missing starter launch');
  return starter.replace(launch,launch+'\n'+launch);
}

export function renderCompilerObservation(root,state,program,caseId) {
  const find=id=>root.querySelector('#'+id);
  const current=traceState(state,program,caseId), trace=current.trace;
  const events=trace?.events??[];
  const ordered=events.filter(e=>['compile','load','launch','compileReuse'].includes(e.kind));
  const expected=['compile','load','launch','compileReuse','launch'];
  const complete=current.state==='completed'&&trace.complete&&ordered.length===expected.length&&
    ordered.every((e,i)=>e.kind===expected[i]&&e.compileId===ordered[0].compileId);
  find('compiler-observed').hidden=!complete;
  find('compiler-observation-message').textContent=complete?'':current.state==='pending'?'Recording the actual browser operations…':
    current.state==='empty'?'Run the program to observe the two launches.':root.querySelector('#execution-timeline')?'No complete repeated-launch observation is available. Inspect the full timeline or run again.':'No complete repeated-launch observation is available. Run again.';
  find('compiler-observation-message').hidden=complete;
  if(!complete)return;
  const runtime=events.find(e=>e.kind==='runtimeLoad'||e.kind==='runtimeReuse');
  find('compiler-runtime-observation').textContent=runtime?.kind==='runtimeLoad'?
    'The browser first loaded the Python, compiler and simulator toolchain.':
    'The browser reused the already loaded toolchain.';
  const captions=['Compile kernel','Load PTX','Execute in GPGPU-Sim','Reuse compiled kernel','Execute in GPGPU-Sim'];
  for(const [id,indices] of [['compiler-first-operations',[0,1,2]],['compiler-repeat-operations',[3,4]]]){
    find(id).replaceChildren(...indices.map(i=>{
      const event=ordered[i],item=document.createElement('li'),label=document.createElement('strong'),time=document.createElement('span');
      item.dataset.operation=event.kind;label.textContent=captions[i];
      time.textContent=event.dur===undefined?'Already compiled':(event.dur/1000).toFixed(3)+' ms';
      item.append(label,time);return item;
    }));
  }
}

export const compilerProgram = `from time import perf_counter
import numpy as np
from numba_cuda_mlir import cuda

@cuda.jit
def add_bias(values, out, bias):
    i = cuda.grid(1)
    if i < values.size:
        out[i] = values[i] + bias

def main():
    values = cuda.to_device(np.arange(1024, dtype=np.float32))
    out = cuda.device_array_like(values)
    bias = np.float32(1)
    cuda.synchronize()

    start = perf_counter()
    add_bias[4, 256](values, out, bias)
    cuda.synchronize()
    first_launch_ms = (perf_counter() - start) * 1000

    samples = []
    for _ in range(5):
        start = perf_counter()
        add_bias[4, 256](values, out, bias)
        cuda.synchronize()
        samples.append((perf_counter() - start) * 1000)
    warm_median_ms = float(np.median(samples))
    result = out.copy_to_host()
    np.testing.assert_array_equal(result, np.arange(1024, dtype=np.float32) + bias)
    print("first_launch_ms =", first_launch_ms)
    print("warm_median_ms =", warm_median_ms)
    print("first_value =", result[0])
    print("compiled_signatures =", len(add_bias.signatures))
    return result

if __name__ == "__main__":
    actual = main()
`;
const markdown=source=>({cell_type:'markdown',metadata:{},source});
const code=source=>({cell_type:'code',metadata:{},source,execution_count:null,outputs:[]});
export function compilerNotebook(nativeSupport) {
 return {nbformat:4,nbformat_minor:2,metadata:{kernelspec:{display_name:'Python 3',language:'python',name:'python3'},language_info:{name:'python'},accelerator:'GPU'},cells:[
  markdown('# What happens at the first launch?\n\nOptional lab after “One thread, one element”. Use an NVIDIA GPU with compute capability 7.0 or later, Python 3.12 and a CUDA 12-compatible driver. In Colab choose Runtime → Change runtime type → GPU. First run the read-only environment check. Continue only after it reports a supported device and your Python/package environment is compatible. Predict whether first_launch_ms or warm_median_ms will be larger.'),
  markdown('## Review the environment before setup\n\nThe preflight cell reports the Python environment, installed packages, NVIDIA driver, CUDA runtime and device. It does not install packages. On Jetson check JetPack, Python and compatible ARM64 wheels. If setup is needed in a compatible CUDA 12 environment, first review the plan in a separate cell: \n\n```python\n%pip install --dry-run "numba-cuda-mlir[cu12]==0.6.0" "numpy>=1.26,<2.5"\n```\n\nOnly after you choose to install a compatible plan, repeat without --dry-run, restart the kernel and rerun preflight.'),
  code(nativeSupport.trimEnd()+'\n\nNATIVE_READY = lab_preflight()\nif sys.version_info[:2] != (3, 12):\n    NATIVE_READY = False\n    print("This lab uses Python 3.12; review the package plan for your environment.")'),
  code('if not NATIVE_READY:\n    raise RuntimeError("Resolve the environment checks before measuring.")\n\n'+compilerProgram),
  markdown('## Compare the launch times\n\nFind first_launch_ms and warm_median_ms in the output. Both include Python launch overhead, waiting for the GPU and the kernel execution; array allocation and transfers are outside the timed sections. The first launch can also include compilation and runtime initialization. A slower first launch is consistent with that extra work, but the difference does not isolate compiler time. Clock changes and scheduling can also affect the result.\n\nRun the next cell unchanged. It uses the same function, argument types and running process, so its first launch can reuse an already compiled kernel.'),
  code('actual = main()'),
  markdown('## Change a value without changing its type\n\nThe next cell uses the existing function twice, with float32 values 1 and 7. Predict first_value for each call, then run the cell. Compare signatures_before with signatures_after: did a new value of the same type require another compiled version? Change np.float32(7) to np.float32(11) in this cell and run it again. Check first_value and both signature counts. The function is not redefined during this comparison.'),
  code('values = cuda.to_device(np.arange(1024, dtype=np.float32))\nout = cuda.device_array_like(values)\nbefore = len(add_bias.signatures)\nfor bias in (np.float32(1), np.float32(7)):\n    add_bias[4, 256](values, out, bias)\n    cuda.synchronize()\n    print("bias =", float(bias), "first_value =", out.copy_to_host()[0])\nprint("signatures_before =", before)\nprint("signatures_after =", len(add_bias.signatures))'),
  markdown('## Connect the compiler to the GPU\n\nNumba-CUDA-MLIR lowers the Python kernel through MLIR (a compiler representation), then produces PTX. The CUDA driver turns PTX into machine code for the selected GPU. The CPU launches work; GPU streaming multiprocessors execute the launched threads. MLIR is a compiler representation. PTX (Parallel Thread Execution) is a virtual GPU instruction representation; the driver translates it to target machine code. Neither representation is a hardware execution unit. The browser course uses a separate compatibility compiler: Pyodide (Python on WebAssembly), a bundled Numba frontend lowering to LLVM IR, LLVM’s WebAssembly NVPTX backend producing PTX, and GPGPU-Sim compiled to WebAssembly executing PTX on the CPU. WebAssembly is the browser-side executable format, not a CUDA kernel instruction format. Browser elapsed time is not an NVIDIA GPU benchmark. No MLIR syntax is required to write the kernels in this course.'),
 ]};
}
export function compilerLabHTML(program) {
 return `<div class="lesson-page compiler-lesson">
 <header class="lesson-heading"><h1>What happens at the first launch?</h1><p class="lead">Compare how a Python kernel is prepared in the browser and on a native NVIDIA GPU. The browser repeats the first lesson’s kernel; the native notebook uses array addition.</p></header>
 <section class="reading" aria-labelledby="compiler-browser-title">
   <h2 id="compiler-browser-title">1. Run CUDA Python in your browser</h2>
   <p>No NVIDIA GPU is needed for the browser experiments. <strong>WebAssembly (Wasm)</strong> is a portable executable format that lets the browser run programs such as Python, a compiler and a simulator on your device's CPU. A CUDA kernel is compiled to <strong>PTX</strong> (Parallel Thread Execution), a virtual GPU instruction format.</p>
   <figure class="compiler-pipeline browser-compiler-pipeline" aria-label="Browser compilation and simulation pipeline">
     <div><strong>Python + NumPy</strong><span>Pyodide runs host Python and NumPy in Wasm on the CPU. Only the GPU kernel goes through the compiler.</span></div><span aria-hidden="true">→</span>
     <div><strong>Kernel → Numba → LLVM IR</strong><span>The bundled Numba frontend lowers the GPU kernel to LLVM intermediate representation (IR).</span></div><span aria-hidden="true">→</span>
     <div><strong>LLVM → PTX</strong><span>LLVM's GPU code generator (NVPTX) runs in Wasm and emits PTX.</span></div><span aria-hidden="true">→</span>
     <div><strong>GPGPU-Sim</strong><span>The simulator runs in Wasm on the CPU. It executes the PTX and returns the simulated result.</span></div>
     <figcaption>Everything in this path runs inside the browser. The tools execute as Wasm; PTX describes the GPU kernel's instructions. The native MLIR compiler is not running in the browser.</figcaption>
   </figure>
   <h3>Why can the first launch take longer?</h3>
   <p>Before the first launch, the kernel must be compiled and its PTX loaded into GPGPU-Sim. A second identical launch within the same program can reuse that compiled kernel.</p>
   <section class="compiler-browser-experiment" aria-label="Run two identical CUDA launches in the browser">
     <div class="compiler-experiment-heading">
       <h3>Try it: one program, two launches</h3>
       <p>Predict which operations happen once and which repeat: compile, load and execute. Both launch statements run the same kernel; the program copies and prints the result once. Select Run two launches and compare Observed operations.</p>
     </div>
     <pre class="compiler-browser-code" tabindex="0" aria-label="Complete Python program with two identical kernel launches"><code>${escapeCode(program)}</code></pre>
     <div class="compiler-experiment-controls">
       <button type="button" class="button primary" id="run">Run two launches</button>
       <button type="button" class="button" id="stop" hidden>Stop</button>
       <p id="run-status" class="editor-note" role="status"></p>
     </div>
     <div class="compiler-experiment-result">
       <h3>Console <span class="editor-note">GPGPU-Sim</span></h3>
       <p id="runtime-previous-note" class="editor-note" hidden>Previous program output is shown.</p>
       <pre id="run-output" tabindex="0" aria-label="Program output" hidden></pre>
       <p id="compiler-observation-message" role="status"></p>
       <div id="compiler-observed" hidden aria-live="polite">
         <h3>Observed operations</h3>
         <p id="compiler-runtime-observation" class="editor-note"></p>
         <div class="compiler-launch-comparison">
           <div><h4>First launch</h4><ol id="compiler-first-operations"></ol></div>
           <div><h4>Second identical launch</h4><ol id="compiler-repeat-operations"></ol></div>
         </div>
         <p>The first launch included compilation and PTX loading. The second reused the prepared code. The displayed times are browser operation durations, not physical GPU time or simulated GPU cycles.</p>
       </div>
       <details id="ptx-panel" hidden><summary>Inspect compiled PTX</summary><pre id="ptx-output" tabindex="0" aria-label="Emitted PTX"></pre></details>
       ${timelineMarkup('compiler')}
       <div id="runtime-recovery" hidden><p>Reload the page while online, then run again.</p><button type="button" class="button" id="reload-runner-files">Reload lesson</button><details><summary>File download details</summary><pre id="runtime-error" tabindex="0"></pre></details></div>
     </div>
   </section>
   <p>Choose Run two launches again to observe reuse of the browser toolchain. If it was already loaded, both runs will report reuse. In this browser, each separate Run creates a new simulator and compiler cache; only identical launches <em>within one run</em> reuse compiled kernel code.</p>
   <p>For an editable program with launch records and execution traces, use <a href="#investigate/vector-add">the vector debugging lab</a> after CUDA foundations.</p>
 </section>
 <section class="reading" aria-labelledby="compiler-native-title">
   <h2 id="compiler-native-title">2. Run on a native GPU</h2>
   <p>After <strong>One thread, one element</strong>, try the optional notebook on an NVIDIA GPU. Predict whether the first launch will take longer than repeated launches of the same function.</p>
   <p><strong>MLIR</strong> is an intermediate compiler representation. <strong>PTX</strong> (Parallel Thread Execution) is a virtual GPU instruction representation that the driver translates into target GPU machine code.</p>
   <figure class="compiler-pipeline native-compiler-pipeline" aria-label="Native CUDA compilation pipeline">
     <div><strong>Python kernel</strong><span>Written on the CPU</span></div><span aria-hidden="true">→</span>
     <div><strong>MLIR → PTX</strong><span>Numba-CUDA-MLIR compiles on the CPU</span></div><span aria-hidden="true">→</span>
     <div><strong>GPU machine code</strong><span>Prepared by the CUDA driver</span></div><span aria-hidden="true">→</span>
     <div><strong>GPU threads</strong><span>Execute on a physical GPU</span></div>
     <figcaption>Unlike the browser, native CUDA uses the NVIDIA driver and physical GPU. Streaming multiprocessors (SMs) execute groups of threads.</figcaption>
   </figure>
   <h3>Compare the paths</h3>
   <div class="compiler-compare" role="table" aria-label="Browser and native execution comparison">
     <div role="row" class="compiler-compare-head"><span role="columnheader">Browser</span><span role="columnheader">Native GPU</span></div>
     <div role="row"><span role="cell">Compatibility compiler produces PTX</span><span role="cell">Numba-CUDA-MLIR produces PTX</span></div>
     <div role="row"><span role="cell">GPGPU-Sim executes PTX on the CPU</span><span role="cell">CUDA driver prepares native machine code; GPU executes it</span></div>
     <div role="row"><span role="cell">Learn and verify supported results</span><span role="cell">Measure actual GPU execution with suitable tools</span></div>
   </div>
   <p>The notebook prepares arrays on the GPU and supplies a kernel that adds a value to every element. No knowledge of MLIR syntax is required.</p>
   <p><button class="button primary" id="download-compiler-notebook">Download GPU notebook</button></p>
   <p>Open in Colab or Jupyter. Run the read-only preflight first. It requires Python 3.12, a CUDA 12-compatible driver and an NVIDIA GPU with compute capability 7.0 or later. <a href="#gpu">GPU setup instructions</a></p>
   <h3>What to compare in the notebook</h3>
   <p>Compare <code>first_launch_ms</code> (first launch interval) with <code>warm_median_ms</code> (middle of five repeat intervals), in milliseconds. Both include CPU launch overhead, waiting and GPU execution. The first launch can also include compilation and initialization; the difference does not measure compilation alone.</p>
   <p>Then change a <code>float32</code> argument while keeping the function and argument types. Compare <code>signatures_before</code> with <code>signatures_after</code>: did changing only the value require another compiled version? A signature identifies the compiled argument types.</p>
 </section>
 <p class="compiler-return"><a href="#lesson/vector-add">One thread, one element</a> · <a href="#lesson/first-value">Write your first GPU value</a> · <a href="#course">Course outline</a></p></div>`;
}

// The sequential lesson keeps the fixed two-launch experiment and the
// detailed lab remains reachable at #compiler. No new CUDA indexing concepts.
export function firstLaunchLessonHTML(program,completed=false) {
 const kernel=programExcerpt(program,{from:'@cuda.jit',through:'out[0] = 42'});
 const calls=programExcerpt(program,{from:'kernel[1, 1](out)',through:'result = out.copy_to_host()'});
 return `<article class="foundation-lesson first-launch-lesson">
  <header class="lesson-heading"><h1>What happens at the first launch?</h1><p class="lead">Find out why preparing a kernel can take longer than running it again.</p></header>
  <section class="reading rel-source first-launch-source">
    <h2>Prepare the kernel once</h2>
    <p>The first lesson treated <code>kernel[1, 1](out)</code> as a single step. It is really several: on the first launch the compiler prepares the kernel, and every later launch reuses that work. That is why the first launch in a program is the slow one. A GPU cannot execute Python source directly: a compiler translates the kernel into instructions, and the runtime prepares those instructions for execution.</p>
    <div class="rel-source-pair"><pre><code>${escapeCode(kernel)}</code></pre>
      <p>The decorator marks the function for compilation. When the host first launches it with an array, the compiler prepares code for that argument type. The next identical launch can reuse the prepared code.</p></div>
  </section>
  <section class="reading compiler-paths" aria-labelledby="paths-title">
    <h2 id="paths-title">Two ways to run CUDA Python</h2>
    <p>Both paths produce <strong>PTX</strong> (a virtual GPU instruction format). <strong>WebAssembly</strong> (Wasm) lets the browser run Python, compiler and simulator software on your CPU; it is not a GPU instruction format.</p>
    <figure class="compiler-path-figure" aria-label="Conceptual browser and native kernel compilation paths">
      <div class="compiler-path browser"><h3>In this browser</h3>
        <div class="compiler-host-boundary"><strong>CPU · Wasm software</strong>
          <div class="compiler-component">Python kernel<small>Pyodide</small></div>
          <span class="compiler-down" aria-hidden="true">↓</span>
          <div class="compiler-component">Compiler<small>Numba: LLVM IR<br>LLVM: PTX</small></div>
          <span class="compiler-down" aria-hidden="true">↓</span>
          <div class="compiler-component compiler-execution">GPGPU-Sim<small>Loads and executes PTX on CPU</small></div>
        </div></div>
      <div class="compiler-path native"><h3>On an NVIDIA GPU</h3>
        <div class="compiler-host-boundary"><strong>CPU · native software</strong>
          <div class="compiler-component">Python kernel<small>Python</small></div>
          <span class="compiler-down" aria-hidden="true">↓</span>
          <div class="compiler-component">Compiler<small>Numba-CUDA-MLIR<br>MLIR → PTX</small></div>
          <span class="compiler-down" aria-hidden="true">↓</span>
          <div class="compiler-component">CUDA driver<small>Prepares GPU machine code</small></div>
        </div>
        <span class="compiler-down" aria-hidden="true">↓</span>
        <div class="compiler-device-boundary"><strong>GPU · hardware</strong><div class="compiler-component compiler-execution">Threads<small>Execute machine code</small></div></div>
      </div>
      <figcaption>LLVM IR and MLIR are intermediate compiler representations. The browser’s compatibility compiler is different from the native MLIR compiler. The browser does not execute on an NVIDIA GPU.</figcaption>
    </figure>
  </section>
  <section class="reading first-launch-practical">
    <h2>Compare two identical launches</h2>
    <p>The first launch may take longer because preparing the kernel adds work. The second uses the same function and array type.</p>
    <section class="compiler-browser-experiment" aria-label="Run two identical CUDA launches in the browser">
      <div class="compiler-experiment-heading">
        <div class="rel-source-pair"><pre><code>${escapeCode(calls)}</code></pre><p>These are the two launches in the fixed program. It writes the same value twice and copies the result once. Predict: which operations happen once, and which repeat?</p></div>
      </div>
      <div class="compiler-experiment-controls">
        <button type="button" class="button primary" id="run">Run two launches</button>
        <button type="button" class="button" id="stop" hidden>Stop</button>
        <p id="run-status" class="editor-note" role="status"></p>
      </div>
      <div class="compiler-experiment-result">
        <h3>Console <span class="editor-note">GPGPU-Sim</span></h3>
        <p id="runtime-previous-note" class="editor-note" hidden>Previous program output is shown.</p>
        <pre id="run-output" tabindex="0" aria-label="Program output" hidden></pre>
        <p id="compiler-observation-message" role="status"></p>
        <div id="compiler-observed" hidden aria-live="polite">
          <h3>Observed operations</h3>
          <p id="compiler-runtime-observation" class="editor-note"></p>
          <div class="compiler-launch-comparison">
            <div><h4>First launch</h4><ol id="compiler-first-operations"></ol></div>
            <div><h4>Second launch</h4><ol id="compiler-repeat-operations"></ol></div>
          </div>
          <p>Compare the operations that differ. Compilation and PTX loading are extra work; the second launch reuses the code. Times are measured browser operation durations, not physical GPU time or simulated GPU cycles.</p>
        </div>
        <details id="ptx-panel" hidden><summary>Inspect emitted PTX (optional)</summary><p class="editor-note">Scroll inside the code to read the emitted instructions.</p><pre class="compiler-browser-code" id="ptx-output" tabindex="0" aria-label="Emitted PTX"></pre></details>
        <div id="runtime-recovery" hidden><p>Reload the page while online, then run again.</p><button type="button" class="button" id="reload-runner-files">Reload lesson</button><details><summary>File download details</summary><pre id="runtime-error" tabindex="0"></pre></details></div>
      </div>
    </section>
    <p>Run two launches again if you want to compare toolchain reuse. Each separate Run starts a new compiler cache and simulator; the prepared kernel is reused by the two launches <em>within</em> one run, not across separate runs.</p>
    <details class="compiler-full-source"><summary>Full program used for this experiment</summary><pre class="compiler-browser-code" tabindex="0" aria-label="Complete fixed Python program"><code>${escapeCode(program)}</code></pre></details>
  </section>
  <section class="reading lesson-explanation">
    <h2>Key takeaway</h2><p>A first launch may prepare code as well as execute it. On a native GPU, the same function and argument types can reuse prepared code on later launches. Browser timings cannot measure how long native GPU execution takes.</p>
  </section>
  <details id="first-launch-native" class="native-card resource-row">
    <summary>${materialSymbol("science","resource-icon")}<span class="resource-copy"><strong>Optional native GPU experiment</strong><span>Time the same one-value kernel on compatible NVIDIA hardware.</span></span>${materialSymbol("chevron_right","resource-chevron")}</summary>
    <div class="resource-body">
      <p><button id="download-compiler-notebook" class="button" type="button">Download GPU notebook</button></p>
      <p class="editor-note">Use Python 3.12, a CUDA 12-compatible driver, and an NVIDIA GPU with compute capability 7.0 or later. The notebook checks the environment before setup.</p>
      <p><a href="#compiler">Further compiler investigation</a> · full timeline and advanced native experiment (after “One thread, one element”)</p>
    </div>
  </details>
  <section class="lesson-completion" aria-label="Lesson completion"><label class="completion-label"><input type="checkbox" id="complete" aria-describedby="completion-note" ${completed?'checked':''}> Mark lesson complete</label><p id="completion-note" role="status"></p></section>
  <nav class="lesson-footer" aria-label="Lesson sequence">
    <a class="lesson-card" href="#lesson/first-value"><span class="lesson-direction">← Previous lesson</span><strong>Write your first GPU value</strong></a>
    <a class="lesson-card lesson-next" href="#lesson/vector-add"><span class="lesson-direction">Next lesson →</span><strong>One thread, one element</strong></a>
  </nav>
 </article>`;
}

const singleValueNativeProgram = `from time import perf_counter
import numpy as np
from numba_cuda_mlir import cuda

@cuda.jit
def kernel(out):
    out[0] = 42

def main():
    out = cuda.to_device(np.zeros(1, dtype=np.float32))
    cuda.synchronize()

    start = perf_counter()
    kernel[1, 1](out)
    cuda.synchronize()
    first_launch_ms = (perf_counter() - start) * 1000

    samples = []
    for _ in range(5):
        start = perf_counter()
        kernel[1, 1](out)
        cuda.synchronize()
        samples.append((perf_counter() - start) * 1000)

    warm_median_ms = float(np.median(samples))
    result = out.copy_to_host()
    print("first_launch_ms =", first_launch_ms)
    print("warm_median_ms =", warm_median_ms)
    print("out =", result.tolist())
    return result

actual = main()
`;
export function firstLaunchNotebook(nativeSupport) {
 const notebook=compilerNotebook(nativeSupport);
 notebook.cells=[markdown('# What happens at the first launch?\n\nOptional native experiment for this lesson. Use the same one-value kernel as the first lesson. Compare the first launch with five repeated launches of the unchanged function and argument type. Use a new notebook kernel session for a cold compilation. Use a compatible NVIDIA GPU, Python 3.12 and CUDA 12 driver.'),
  notebook.cells[1],notebook.cells[2],
  markdown('## Predict and run\n\nThe code creates a device array once. Each timed interval includes Python overhead, a kernel launch, and waiting for it with cuda.synchronize(). Copies to and from the device are outside those intervals. Predict which interval may take longer.'),
  code('if not NATIVE_READY:\n    raise RuntimeError("Resolve the environment checks before measuring.")\n\n'+singleValueNativeProgram),
  markdown('## Compare the results\n\nCompare first_launch_ms with warm_median_ms (middle of five repeat measurements). Both use the CPU clock and include launch overhead and waiting for the GPU. The first launch may also compile and load the kernel. A difference does not isolate compiler time, and the first interval is not guaranteed to be longer on every run. Confirm out = [42.0]. Run the next cell unchanged; it reuses the same function and argument type in the running process.'),
  code('actual = main()'),
  markdown('Browser observations measure Wasm compiler and GPGPU-Sim operations on a CPU. Native intervals include physical GPU execution and are not comparable GPU benchmarks. The native backend uses Numba-CUDA-MLIR; the browser uses a separate compatibility compiler.')
 ];return notebook;
}
