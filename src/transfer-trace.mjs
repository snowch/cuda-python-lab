import {renderPythonLines} from './editor.mjs';
import {mountSteps} from './step-controller.mjs';
import {splitProgram} from './host-program.mjs';
import {supportedTransfers, transferCounts, transferObservation} from './transfer-model.mjs';

export const transferTrace = `<section class="reading transfer-trace" aria-labelledby="transfer-title">
  <h2 id="transfer-title">Follow the starter program</h2>
  <p id="transfer-case"></p>
  <p>The host is the CPU running Python. The device is the GPU running the kernel. Each <code>float32</code> element occupies four bytes. The trace counts requested array payload and source-level accesses. Physical memory traffic and timing require separate measurement.</p>
  <div class="worked-example">
    <pre id="transfer-code-panel" class="worked-source" tabindex="0" aria-label="Complete worked affine program"><code id="transfer-code"></code></pre>
    <div class="stride-controls">
      <button class="button" data-prev type="button" aria-label="Back one transfer step">Back</button>
      <label>Operation<select id="transfer-step" data-step-select></select></label>
      <button class="button primary" data-next type="button" aria-label="Next transfer step">Next</button>
    </div>
    <div class="worked-body" aria-live="polite">
      <p><strong>What</strong> <span id="transfer-what"></span></p>
      <p><strong>Why</strong> <span id="transfer-why"></span></p>
      <div class="transfer-memory">
        <section><h3>Host · CPU memory</h3><p id="transfer-host"></p></section>
        <section><h3>Device · GPU buffers</h3><p id="transfer-device"></p></section>
      </div>
      <dl class="transfer-totals">
        <div><dt>Host to device</dt><dd id="transfer-h2d"></dd></div>
        <div><dt>Device to host</dt><dd id="transfer-d2h"></dd></div>
        <div><dt>Copied so far</dt><dd id="transfer-total"></dd></div>
      </dl>
    </div>
  </div>
  <p class="editor-note">The two sides show where the program uses its arrays. They make no assumption about separate physical DRAM or the connection between CPU and GPU.</p>
</section>`;

export const transferPractical = `<div id="transfer-practical">
  <p>Run the starter and look at the final array. To count its three array payloads, add <code>print(x_host.nbytes, y_host.nbytes, result.nbytes)</code> immediately before <code>return result</code> and run again. Repeat with the other case.</p>
  <h3>Compare repeated launches</h3>
  <p>Try two launches with <strong>Keep data on the GPU</strong> and again with <strong>Copy on every launch</strong>. Predict and compare the printed counts and final array. Both programs reuse the same three device buffers. Each launch uses identical inputs and replaces every output.</p>
  <div class="experiment-choices">
    <label>Launches<select id="transfer-launches"><option>1</option><option selected>2</option><option>3</option></select></label>
    <label>Copy policy<select id="transfer-policy"><option value="resident">Keep data on the GPU</option><option value="every">Copy on every launch</option></select></label>
  </div>
  <p id="transfer-comparison-question"></p>
  <details><summary>Check the logical byte calculation</summary>
    <p id="transfer-comparison"></p>
    <p>Allocation reserves space and adds zero to copy payload. The same inputs and formula give the same final array without requiring the same number of copies.</p>
  </details>
  <p>Proposed loop and output, after the buffer allocations.</p>
  <pre id="transfer-preview" tabindex="0" aria-label="Proposed loop and output"></pre>
  <p id="transfer-scope" role="status"></p>
  <button type="button" class="button" id="transfer-apply">Apply comparison to Python</button>
  <p>Check the proposed changes, apply, write your prediction and use <strong>Run</strong>.</p>
</div>`;

function traceStages(code, fixture) {
  const n = fixture.scalars.n, bytes = n*4;
  const launch = fixture.blocks[0]*fixture.threads[0];
  const line = text => code.findIndex(line=>line.trim().startsWith(text));
  return [
    {title:'Create x_host', lines:[line('x_host =')], host:1, device:0, uploaded:0, downloaded:0,
      what:'Python creates x_host in CPU memory.',why:'The host prepares the first input.'},
    {title:'Copy x',lines:[line('x = cuda.to_device')],host:1,device:1,uploaded:1,downloaded:0,
      what:`cuda.to_device allocates x and copies ${bytes} bytes from x_host.`,why:'The kernel reads x from a device buffer.'},
    {title:'Create y_host',lines:[line('y_host =')],host:2,device:1,uploaded:1,downloaded:0,
      what:'Python creates y_host in CPU memory. The earlier x copy remains on the device.',why:'The host prepares the second input.'},
    {title:'Copy y',lines:[line('y = cuda.to_device')],host:2,device:2,uploaded:2,downloaded:0,
      what:`cuda.to_device allocates y and copies ${bytes} bytes from y_host.`,why:'The kernel also needs the y input.'},
    {title:'Allocate out',lines:[line('out = cuda.device_array')],host:2,device:3,uploaded:2,downloaded:0,
      what:`cuda.device_array reserves ${bytes} bytes for out. This line requests zero copied bytes.`,why:'The kernel needs a destination and will supply its values.'},
    {title:'Launch kernel',lines:[line('kernel[')],host:2,device:3,uploaded:2,downloaded:0,
      what:`Python launches ${launch} threads.`,why:'The launch gives the kernel enough threads to cover the array.'},
    {title:'Guard indices',lines:[line('i = cuda.grid'),line('if i < n')],host:2,device:3,uploaded:2,downloaded:0,
      what:`The first ${n} threads pass i < n. The other ${launch-n} threads skip the assignment.`,why:'The guard prevents threads beyond the end from accessing the arrays.'},
    {title:'Read and write',lines:[line('out[i] =')],host:2,device:3,uploaded:2,downloaded:0,
      what:`One active thread reads x[i] and y[i] and writes out[i]. Across the launch that is ${2*n} reads and ${n} writes.`,why:'The affine calculation uses device arrays already present. These are source-level operations.'},
    {title:'Copy result',lines:[line('result = out.copy_to_host')],host:3,device:3,uploaded:2,downloaded:1,
      what:`copy_to_host copies ${bytes} bytes into the host result array.`,why:'Python needs a host array to read or print the result.'},
    {title:'Print result',lines:[line('print("out =')],host:3,device:3,uploaded:2,downloaded:1,
      what:'Python prints result.',why:'The three copy requests account for the array payload. Printing reads the host result.'},
  ];
}

export function mountTransferTrace({find,starter,fixture,source,runState,canApply,apply,onApplied,casePrompt}) {
  const code = find('transfer-code');
  const panel = find('transfer-code-panel');
  const launches = find('transfer-launches');
  const policy = find('transfer-policy');
  const applyButton = find('transfer-apply');
  const observed = find('transfer-observed');
  let activeFixture, programs, lines, stages, lastOpenSource;
  const show = (id,value) => {
    const element = find(id);
    if (element.textContent!==value) element.textContent=value;
  };
  const controller = mountSteps(find('transfer-title').closest('section'),[],index=>{
    const stage = stages[index];
    const bytes = activeFixture.scalars.n*4;
    for (const [number,line] of lines.entries()) line.classList.toggle('current-line',stage.lines.includes(number));
    const line = lines[stage.lines[0]];
    const offset = line.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    if (offset<0 || offset+line.offsetHeight>panel.clientHeight) panel.scrollTop += offset-10;
    show('transfer-what',stage.what);
    show('transfer-why',stage.why);
    const buffers = (names,count) => names.slice(0,count).map(name=>`${name} (${bytes} bytes)`).join(', ') || 'No buffers yet';
    show('transfer-host',buffers(['x_host','y_host','result'],stage.host));
    show('transfer-device',buffers(['x','y','out'],stage.device));
    show('transfer-h2d',stage.uploaded*bytes+' bytes');
    show('transfer-d2h',stage.downloaded*bytes+' bytes');
    show('transfer-total',(stage.uploaded+stage.downloaded)*bytes+' bytes');
  });
  const proposed = () => [...programs.values()].find(p=>p.format==='counts' &&
    p.launches===Number(launches.value) && p.policy===policy.value);
  function preview() {
    const next = proposed();
    const baseline = transferCounts(next.n,next.launches,1);
    const repeated = transferCounts(next.n,next.launches,next.launches);
    show('transfer-comparison-question',`For ${next.launches} ${next.launches===1?'launch':'launches'} on ${next.n} elements, what changes when copies repeat, and what stays the same?`);
    show('transfer-comparison',`Keep data on the GPU: ${baseline.upload} bytes up + ${baseline.download} down = ${baseline.total}. Copy on every launch: ${repeated.upload} bytes up + ${repeated.download} down = ${repeated.total}. Both request ${baseline.reads} source-level reads and ${baseline.writes} writes.`);
    const changed = next.source!==source();
    const hostOnly = splitProgram(source())?.kernel===splitProgram(next.source).kernel;
    const start = next.source.indexOf('    upload_bytes =');
    const end = next.source.indexOf('    return result',start) + '    return result'.length;
    show('transfer-preview',next.source.slice(start,end));
    show('transfer-scope',changed
      ? (hostOnly?'Replaces this case’s host program.':'Replaces this program and may change the shared kernel.')+' Undo is available under program options.'
      : 'This comparison is open in the editor.');
    applyButton.disabled = !changed || !canApply();
  }
  function update() {
    const current = fixture();
    if (activeFixture!==current) {
      activeFixture=current;
      const example=starter();
      programs=supportedTransfers(example,current);
      code.replaceChildren();
      lines=renderPythonLines(example,code);
      stages=traceStages(example.trimEnd().split('\n'),current);
      show('transfer-case',`Starter example for ${current.scalars.n} elements. The editable experiment appears below.`);
      controller.setSteps(stages.map(s=>s.title));
    }
    const currentSource = source();
    const open = programs.get(currentSource);
    if (currentSource!==lastOpenSource && open?.format==='counts') {
      launches.value=String(open.launches);
      policy.value=open.policy;
    }
    lastOpenSource=currentSource;
    const question = open?.format==='counts'
      ? `Predict the two logical byte counts that this program will print for its ${open.launches} ${open.launches===1?'launch':'launches'}. What final array do you expect?`
      : open ? casePrompt() : 'What does your edited program print? Follow its copy calls and kernel before predicting totals.';
    show('prediction-prompt',question);
    const {busy,failure,result}=runState();
    const currentRun = open && !busy && !failure && !result?.error && result?.source===open.source &&
      result.caseId===current.id && result.status==='Ran in GPGPU-Sim.';
    show('transfer-observed',currentRun ? transferObservation(open,result.output,current) : '');
    observed.hidden=!currentRun;
    preview();
  }
  applyButton.onclick=async()=>{
    const next=proposed();
    if (!canApply() || next.source===source()) return;
    const hostOnly=splitProgram(source())?.kernel===splitProgram(next.source).kernel;
    if (await apply(next.source,hostOnly)) {
      onApplied();
      if (document.activeElement===document.body || document.activeElement===applyButton)
        find('transfer-preview')?.focus({preventScroll:true});
    }
  };
  launches.oninput=policy.oninput=preview;
  update();
  return {update};
}
