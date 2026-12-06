import {firstValueStages, firstValueStep} from './first-value-model.mjs';
import {renderPythonLines} from './editor.mjs';

// Keep the execution lifecycle intact. Program definitions and imports are
// explained once, rather than requiring three preparatory clicks.
export const coreStages = [
  {...firstValueStages[3], state:3, title:'Create the CPU array'},
  {...firstValueStages[4], state:4, title:'Copy data to GPU'},
  {...firstValueStages[5], state:5, title:'Compile the kernel',
    what:'On the first launch for these argument types, the compiler translates the Python kernel into PTX, an intermediate GPU instruction format. GPGPU-Sim executes PTX in the browser.',
    why:'The GPU needs executable instructions, not Python source.'},
  {...firstValueStages[6], state:6, title:'Load compiled code',
    what:'The runtime makes the compiled kernel available to the device. The diagram represents this logical code transfer.',
    why:'The GPU needs both code and data. A later launch can reuse the prepared kernel.'},
  {...firstValueStages[7], state:7, title:'Launch one thread'},
  {...firstValueStages[8], state:8, title:'Write the device value'},
  {...firstValueStages[9], state:9, title:'Copy the result back'},
  {...firstValueStages[10], state:10, title:'Read the result'},
];

const sourceText = text => text.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))
  .replace(/(?<!\w)(?:kernel\[1, 1\]\(out\)|out\[0\]|out_host|float32|copy_to_host\(\)|main\(\)|result\.tolist\(\)|out|@cuda\.jit)(?!\w)/g,word=>'<code>'+word+'</code>');

export const traceMarkup = `<section class="first-value-walkthrough" id="walkthrough" aria-labelledby="trace-title">
  <h2 id="trace-title">Follow the program</h2>
  <p>Python defines the kernel and host function before running <code>main()</code>. The <code>@cuda.jit</code> decorator marks the kernel for compilation. Follow the highlighted line through each stage.</p>
  <div class="worked-example">
    <pre class="worked-source" tabindex="0" aria-label="Complete worked Python program"><code id="worked-python"></code></pre>
    <div class="worked-toolbar">
      <strong id="worked-stage">Before execution</strong>
      <div class="worked-controls" role="group" aria-label="Worked example">
        <button class="button" data-prev type="button" aria-label="Previous walkthrough step">Previous</button>
        <span id="worked-count" aria-hidden="true"></span>
        <button class="button primary" data-next type="button" aria-label="Next walkthrough step">Next</button>
      </div>
    </div>
    <div class="worked-body">
      <div class="worked-explanations">${coreStages.map(({what,why})=>`
        <div class="worked-explanation" aria-hidden="true">
          <div class="explanation-row"><strong>What</strong><p>${sourceText(what)}</p></div>
          <div class="explanation-row"><strong>Why</strong><p>${sourceText(why)}</p></div>
        </div>`).join('')}
      </div>
      <figure class="worked-architecture">
        <div id="worked-architecture"></div>
        <figcaption>Simplified discrete-GPU model. The arrays are separate allocations even on a GPU that shares physical memory with the CPU.</figcaption>
      </figure>
      <p id="worked-expected"></p>
    </div>
    <p id="worked-announcement" class="worked-sr" role="status" aria-atomic="true"></p>
  </div>
  <p class="foundation-followup"><a href="#compiler">Explore first-launch compilation</a> · Browser and native GPU paths</p>
</section>`;

export const firstValueExercises = `<ol class="first-value-exercises">
  <li><strong>Run the starter program.</strong> Find <code>cuda.to_device(out_host)</code>. Run and check the Console for <code>out = [42.0]</code>.</li>
  <li><strong>Change the value written by the GPU.</strong> Replace <code>out[0] = 42</code> with <code>out[0] = 73</code>. Predict and run again.</li>
  <li><strong>Check the original CPU array.</strong> Keep 73. In <code>main()</code>, add <code>print(out_host.tolist())</code> immediately before <code>return result</code>, with the same indent. Predict both outputs, then run.</li>
</ol>`;

export const firstValueInterpretation = `<section class="first-value-interpretation" aria-labelledby="first-interpret">
  <h2 id="first-interpret">Understand your result</h2>
  <p id="first-run-interpretation" hidden></p>
  <p>The third experiment starts the host array at zero, stores 73 on the GPU and prints both CPU arrays.</p>
  <h3 id="expected-third-experiment">Expected values for the third experiment</h3>
  <dl class="first-value-compare" aria-labelledby="expected-third-experiment">
    <div><dt>Copied CPU array</dt><dd><code>out = [73.0]</code></dd></div>
    <div><dt>Original CPU array</dt><dd><code>[0.0]</code></dd></div>
  </dl>
  <p>The first line reads <code>result</code>, the CPU copy. The second reads <code>out_host</code>, which still holds its starting value. The diagram models the intermediate contents of <code>out</code> on the GPU. Neither print reads directly from device memory.</p>
  <details>
    <summary>Optional experiment · Start the host array at 5</summary>
    <p>Keep the store of 73 and both prints. Replace <code>np.zeros(1, dtype=np.float32)</code> with <code>np.array([5], dtype=np.float32)</code>. Predict which printed value will change, then run again.</p>
  </details>
  <fieldset class="first-value-check">
    <legend>Check your understanding <span>(optional)</span></legend>
    <p>In the third experiment, why does the original CPU array still contain zero after the GPU writes 73?</p>
    <label><input type="radio" name="first-value-check" value="host"> The kernel writes to the original CPU array.</label>
    <label><input type="radio" name="first-value-check" value="device"> The kernel writes to the separate device array.</label>
    <label><input type="radio" name="first-value-check" value="copy"> Copying the result resets the original CPU array.</label>
    <p id="first-check-feedback" role="status"></p>
  </fieldset>
</section>`;

const box = (x,y,width,height,kind='frame',object='')=>`<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="5" class="${kind}"${object ? ' data-diagram-object="'+object+'"' : ''}/>`;
const label = (x,y,value,kind='label')=>`<text x="${x}" y="${y}" class="${kind}" text-anchor="middle">${value}</text>`;

function diagram(size, viewBox, drawing) {
  const arrow = (path,kind='data')=>`<path d="${path}" class="flow ${kind}" marker-end="url(#worked-${size}-${kind})"/>`;
  const markers = ['data','code','launch'].map(kind=>`<marker id="worked-${size}-${kind}" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path class="arrow ${kind}" d="M0.5 0.5L5.5 3L0.5 5.5Z"/></marker>`).join('');
  return `<svg class="diagram-${size}" viewBox="${viewBox}" aria-hidden="true" focusable="false"><defs>${markers}</defs>${drawing(arrow)}</svg>`;
}

function hostActivity(index) {
  return ['', 'Define program', 'main()', 'main()', 'main()', 'Compile kernel', 'main()', 'main()', '', 'main()', 'Print result'][index];
}

function array(x,y,width,name,value,active) {
  return value === null ? '' : box(x-width/2,y,width,28,active?'active':'object',name) + label(x,y+20,`${name} [${value}]`,'value');
}

function wideArchitecture(step,index,arrow) {
  const activity = hostActivity(index);
  const gpuActive = step.thread ? 'active' : 'frame';
  const instructions = (x,y,name)=>box(x-80,y,160,27,'instructions',name)+label(x,y+19,name,'instruction-label');

  // Keep the instruction objects in their own row, outside the array memory boxes.
  const components =
    box(4,4,212,269)+box(304,4,212,269)+label(110,26,'CPU / Host','heading')+label(410,26,'GPU / Device','heading')+
    box(14,38,192,54,activity?'active':'frame')+box(314,38,192,54,gpuActive)+
    label(110,58,'CPU cores')+label(410,58,'GPU compute')+
    (activity?label(110,80,activity,'activity'):'')+
    (step.thread?label(410,80,index===7?'1 thread submitted':'Thread 0','activity'):'')+
    (step.compiled?instructions(110,103,'Compiled kernel'):'')+
    (step.loaded?instructions(410,103,'Loaded kernel'):'')+
    box(14,145,192,118,index===3||index===9?'active':'frame')+
    box(314,145,192,118,index===4||index===8?'active':'frame')+
    label(110,165,'Host memory')+label(410,165,'Device memory')+
    array(110,177,160,'out_host',step.host,index===3)+array(410,177,160,'out',step.device,index===4||index===8)+
    array(110,220,160,'result',step.result,index>=9);
  const connections = {
    3:()=>arrow('M22 93 V191 H28'),
    4:()=>arrow('M191 191 H328')+label(260,181,'Copy data','flow-label'),
    5:()=>arrow('M110 92 V101','code'),
    6:()=>arrow('M191 116 H328','code')+label(260,105,'Load code','flow-label'),
    7:()=>arrow('M207 70 H312','launch')+label(260,55,'Launch','flow-label'),
    8:()=>arrow('M329 116 H322 V76 H347','code')+arrow('M490 83 H500 V192 H492'),
    9:()=>arrow('M328 191 H260 V234 H192')+label(260,254,'Copy back','flow-label'),
    10:()=>arrow('M29 234 H21 V93'),
  };
  return components+(connections[index]?.() ?? '');
}

function phoneArchitecture(step,index,arrow) {
  const activity = hostActivity(index);
  const descriptions = {'Define program':'Define','Compile kernel':'Compile','Print result':'Print'};
  const instructions = (y,action) => box(17,y,100,47,'instructions',action+' kernel')+
    label(67,y+20,action,'instruction-label')+label(67,y+39,'kernel','instruction-label');
  const components =
    box(2,2,284,148)+box(2,237,284,151)+label(144,22,'CPU / Host','heading')+label(144,257,'GPU / Device','heading')+
    box(16,31,101,52,activity?'active':'frame')+box(16,266,101,52,step.thread?'active':'frame')+
    label(67,51,'CPU cores')+label(67,286,'GPU compute')+
    (activity?label(67,74,descriptions[activity] ?? activity,'activity'):'')+
    (step.thread?label(67,309,index===7?'1 thread':'Thread 0','activity'):'')+
    (step.compiled?instructions(94,'Compiled'):'')+(step.loaded?instructions(329,'Loaded'):'')+
    box(126,31,147,110,index===3||index===9?'active':'frame')+
    box(126,266,147,110,index===4||index===8?'active':'frame')+
    label(199,51,'Host memory')+label(199,286,'Device memory')+
    array(199,58,132,'out_host',step.host,index===3)+array(199,293,132,'out',step.device,index===4||index===8)+
    array(199,101,132,'result',step.result,index>=9);
  const connections = {
    3:()=>arrow('M117 72 H132'),
    4:()=>arrow('M266 72 H279 V307 H266')+label(221,197,'Copy data','flow-label'),
    5:()=>arrow('M67 83 V93','code'),
    6:()=>arrow('M67 141 V178 H8 V354 H16','code')+label(55,199,'Load code','flow-label'),
    7:()=>arrow('M16 69 H8 V213 H67 V265','launch')+label(45,199,'Launch','flow-label'),
    8:()=>arrow('M30 329 V319','code')+arrow('M117 306 H132'),
    9:()=>arrow('M266 307 H279 V115 H266')+label(220,197,'Copy back','flow-label'),
    10:()=>arrow('M132 115 H121 V66 H117'),
  };
  return components+(connections[index]?.() ?? '');
}

function architecture(step,index) {
  return diagram('wide','0 0 520 277',arrow=>wideArchitecture(step,index,arrow))+
    diagram('phone','0 0 288 390',arrow=>phoneArchitecture(step,index,arrow));
}

export function mountFirstValueTrace(root, starter) {
  const find = id=>root.querySelector('#'+id);
  const lines = renderPythonLines(starter, find('worked-python'));
  const lineText = starter.trimEnd().split('\n');
  const explanations = root.querySelectorAll('.worked-explanation');
  const previous = root.querySelector('[data-prev]');
  const next = root.querySelector('[data-next]');
  let index = 0;
  const stages=coreStages;

  function render(announce=false) {
    const stage = stages[index];
    const state = firstValueStep({host:0, store:42},stage.state);
    const count = `${index+1} / ${stages.length}`;
    const display = find('worked-architecture');
    const arrays = [['Original CPU array',state.host],['Device array',state.device],['Copied CPU array',state.result]]
      .filter(([,value])=>value!==null).map(([name,value])=>`${name} [${value}].`).join(' ');
    find('worked-stage').textContent = stage.title;
    find('worked-count').textContent = count;
    for (const [i,line] of lines.entries()) line.classList.toggle('current-line',stage.lines.includes(lineText[i]));
    const panel=find('worked-python').parentElement;
    const active=lines.filter(line=>line.classList.contains('current-line'));
    if(active.length){
      const line=active[0], box=line.getBoundingClientRect(), frame=panel.getBoundingClientRect();
      if(box.top<frame.top || box.bottom>frame.bottom) panel.scrollTop+=box.top-frame.top-12;
    } else panel.scrollTop=0;
    explanations.forEach((el,i)=>el.setAttribute('aria-hidden',String(i!==index)));
    display.innerHTML = architecture(state,stage.state);
    display.setAttribute('role','img');
    display.setAttribute('aria-label',`CPU cores and host memory. GPU compute and device memory. ${stage.what} ${arrays}`.trim());
    find('worked-expected').textContent = index===stages.length-1?'Expected from the starter · out = [42.0]':'';
    previous.setAttribute('aria-disabled',String(index===0));
    next.setAttribute('aria-disabled',String(index===stages.length-1));
    if (announce) find('worked-announcement').textContent = `Step ${count}. ${stage.title}. ${stage.what} ${stage.why}`;
  }
  previous.onclick = ()=>{ if (index>0) { index--; render(true); } };
  next.onclick = ()=>{ if (index<stages.length-1) { index++; render(true); } };
  render();
}

export function mountFirstValueInterpretation(root) {
  const feedback = root.querySelector('#first-check-feedback');
  root.querySelector('.first-value-check').onchange = ({target}) => {
    feedback.textContent = target.value === 'device'
      ? 'Correct. The kernel receives out. The copy back creates a new CPU array called result.'
      : 'Look at the argument to kernel[1, 1]. Which allocation does out refer to?';
  };
}

export function firstValueRunNote(program, result) {
  if (result.error || result.status !== 'Ran in GPGPU-Sim.') return '';
  if (!program) return 'For your edited program, read the Console in the order of your print statements.';
  const [copy, original] = result.output.split('\n');
  const observed = row => /^\[(\s*[-+]?\d+(?:\.\d+)?\s*)\]$/.exec(row)?.[1];
  const copied = observed(copy?.replace(/^out = /,''));
  const host = observed(original);
  if (copied === undefined || Number(copied)!==program.store || (program.printed && (host===undefined || Number(host)!==program.host))) {
    return 'The output differs from the walkthrough’s prediction for this source. Check the lines printed in the Console.';
  }
  return program.printed
    ? `The copied CPU array contains ${Number(copied)}. The original CPU array still contains ${Number(host)}.`
    : `This run printed ${Number(copied)} from the copied CPU array. Add a print of out_host to observe the original.`;
}
