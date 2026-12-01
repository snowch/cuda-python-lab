import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {strideObservation, stridePrediction, stridePrograms} from './grid-stride-model.mjs';
import {visualSelection,drawThreads} from './visual-selection.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';

export const strideMarkup = `<section class="value-trace stride-map" aria-labelledby="trace-title">
  <header>
    <h2 id="trace-title" tabindex="-1">Follow a thread through the loop</h2>
    <p>In Lesson 2, cuda.grid(1) gave each thread its own global index. Here each thread starts at that index, then visits more positions. cuda.gridDim.x counts blocks and cuda.blockDim.x counts threads per block. Their product is the total launched threads. The stride is the distance between successive indices; adding the total thread count keeps the threads on separate positions.</p>
  </header>
  <p id="stride-context"></p>
  <p class="editor-note">Visits are calculated from the open Python. The map gives no timing or order between threads.</p>
  <p id="stride-unavailable" hidden>The map covers the lesson’s supplied programs. You can run your edited Python or prepare a comparison below.</p>
  <div id="stride-body" class="worked-example">
    <div class="stride-worked">
      <pre class="worked-source" tabindex="0" aria-label="Loop in the open Python"><code id="stride-code"></code></pre>
      ${workedToolbar('stride','Previous visit','Next visit')}
      <div class="worked-body">
        <div aria-live="polite" aria-atomic="true">
          <p><strong>What happens?</strong> <span id="stride-equation"></span></p>
          <p><strong>Why?</strong> <span id="stride-guard"></span></p>
        </div>
        <p id="stride-trail"></p>
        <p>Tap a thread to follow its loop, or tap an array index to see every visiting thread. Use arrow keys between tiles.</p>
        <div class="logical-map-pair"><div id="stride-blocks" role="group" aria-label="Launch grid by block"></div>
        <div><h3>Visits per array index</h3>
        <p id="stride-counts"></p>
        <p class="editor-note">Outlined tiles show the selected relationships; an underline marks the current visit. ×0 means no visit; ×2 or more means overlapping visits.</p>
        <div id="stride-array" class="stride-array logical-tiles" role="group" aria-label="Inspect modeled visits by array index"></div>
        <p id="stride-owners" aria-live="polite" aria-atomic="true"></p>
        <ul id="stride-owner-paths"></ul></div></div>
      </div>
    </div>
  </div>
</section>`;

export const stridePractical = `<div id="stride-proposal">
      <p id="stride-full-comparison">Use 35 elements and <strong>4 threads per block</strong>. Predict and run <strong>Multiply by two</strong> with <strong>All launched threads</strong>. Record <code>out[7]</code>. A block-width stride can give one index multiple owners. Unordered writes to that index are a race, even if they write the same value. Diagnose this with the counter, not a racing multiplication.</p>
      <p id="stride-short-comparison" hidden>Use 7 elements, <strong>8 threads per block</strong> (16 launched threads), and <strong>All launched threads</strong>. Predict which threads enter the loop. Apply and run <strong>Multiply by two</strong> to see the seven results.</p>
      <p id="stride-counter-note"><strong>Count visits</strong> uses a separate kernel. Each counter starts at zero. An atomic increment counts every addition when several threads reach the same index. This launches <code>count_visits</code>, not a trace of multiplication.</p>
      <p id="stride-full-counter-task">Select <strong>Threads per block</strong> as the stride rule and <strong>Count visits</strong>. Predict the counter at <code>out[7]</code>, apply and run. Correct the stride to <strong>All launched threads</strong> and rerun: every index should be visited once.</p>
      <p id="stride-short-counter-task" hidden>Keep <strong>8 threads per block</strong> and <strong>All launched threads</strong>. Select <strong>Count visits</strong>. Predict which thread visits index 6 and what <code>out[6]</code> will print. What happens to global thread 7? Apply and run; compare all seven counters.</p>
      <div class="map-selectors">
        <label>Threads per block<select id="stride-width"></select></label>
        <label>Stride rule<select id="stride-rule"><option value="grid">All launched threads</option><option value="block">Threads per block</option></select></label>
        <label>Kernel to launch<select id="stride-kind"><option value="multiply">Multiply by two</option><option value="count">Count visits</option></select></label>
      </div>
      <pre id="stride-preview" tabindex="0" aria-label="Proposed Python changes"></pre>
      <p id="stride-scope" role="status" tabindex="-1"></p>
      <button type="button" class="button" id="stride-apply">Apply changes to Python</button>
      <p>Check the preview before applying a change. Write your prediction, then use <strong>Run</strong> below.</p>
      <p class="editor-note">The counter measures visits in its own functional run; the map calculates ownership. Neither measures elapsed GPU time or thread scheduling.</p>
      <details><summary>Try a new launch on paper</summary>
        <p>With 3 blocks of 4 threads and 17 elements, what does global thread 5 visit with the correct stride? If the stride were 4, which other thread could also reach index 5?</p>
        <details><summary>Check your reasoning</summary><p>The correct stride is 12; thread 5 visits only 5 because 17 is outside the array. With stride 4, thread 1 also visits 5. Restoring the total launched thread count separates the visits.</p></details>
      </details>
    </div>`;

export function mountGridStride({root,practical,observation,starter,fixture,source,runState,canApply,apply,onApplied,reveal,onPredictionContext}) {
  const find=id=>root.querySelector('#'+id) ?? practical.querySelector('#'+id);
  const widthMenu=find('stride-width'), ruleMenu=find('stride-rule'), kindMenu=find('stride-kind');
  const applyButton=find('stride-apply');
  let current, programs, lastSource, caseId, selection, phase, lines, cells;

  const controller = mountSteps(root,[],i=>{
    phase=i;
    if (current) renderStep();
  });

  const threads=visualSelection(find('stride-blocks'),chooseThread);
  const array=visualSelection(find('stride-array'),showCell);
  function chooseThread(index) {
    selection={kind:'thread',index};
    const thread=current.model.threads[index],trail=thread.visits;
    threads.refresh([index]);array.refresh(trail);
    find('stride-owners').textContent=trail.length?`Thread ${index} visits indices ${trail.join(', ')}.`:'This thread visits no array index.';
    find('stride-owner-paths').replaceChildren();
    controller.setSteps(trail.length?['Start',...trail.map(i=>'Index '+i),'Stop']:['Bounds check']);
  }
  function showCell(index) {
    selection={kind:'element',index};
    const {owners,threads:modelThreads}=current.model, visitors=owners[index];
    const describe=t=>`Block ${t.block}, thread ${t.local} (global ${t.first})`;
    const firstCommon=visitors.length>1?owners.findIndex(group=>visitors.every(i=>group.includes(i))):-1;
    threads.refresh(visitors);array.refresh([index]);
    controller.setSteps([],'Inspect owners');
    find('stride-equation').textContent=`Index ${index} has ${visitors.length} modeled ${visitors.length===1?'visit':'visits'}.`;
    find('stride-guard').textContent=visitors.length?'Every highlighted thread reaches this index by repeatedly adding the stride. Select one thread to step through its loop.':'No launched thread reaches this index.';
    find('stride-trail').textContent='';
    find('stride-owners').textContent=visitors.length
      ? `Index ${index} has ${visitors.length} modeled ${visitors.length===1?'visit':'visits'}.`+(firstCommon<0?'':` The first index shared by these threads is ${firstCommon}.`)
      : `No thread reaches index ${index}.`;
    find('stride-owner-paths').replaceChildren(...visitors.map(i=>{
      const item=document.createElement('li'),thread=modelThreads[i];
      item.textContent=`${describe(thread)} visits ${thread.visits.join(', ')}.`;return item;
    }));
    lines.forEach((line,l)=>line.classList.toggle('current-line',l===2));
    cells.forEach(cell=>cell.classList.remove('stride-current'));
  }
  function renderStep() {
    if(selection?.kind!=='thread')return;
    const p=current,t=p.model.threads[selection.index],trail=t.visits;
    const last=phase>trail.length;
    const i=phase===0?t.first:last?trail.at(-1)+p.stride:trail[phase-1];
    const expression=phase<=1?t.first:`${i-p.stride} + ${p.stride} = ${i}`;
    find('stride-equation').textContent=`Block ${t.block} × ${p.width} threads per block + local thread ${t.local} gives the first index, ${t.first}. Current index ${expression}.`;
    const operation=p.kind==='count'?`Add one to out[${i}].`:`Write 2 × ${p.inputs[i]} = ${p.inputs[i]*2} to out[${i}].`;
    find('stride-guard').textContent=i>=p.n
      ? `${i} < ${p.n} is false. This thread stops without accessing index ${i}.`
      : phase===0?`Stride ${p.stride} is the ${p.rule==='grid'?`number of launched threads (${p.blocks} × ${p.width})`:`width of one block (${p.width})`}. Advance to check ${i} < ${p.n}.`
      : `${i} < ${p.n} is true. ${operation}`;
    const soFar=trail.slice(0,phase);
    find('stride-trail').textContent=soFar.length?`Visits so far: ${soFar.join(', ')}.`:'No visits yet.';
    const activeLine=phase===0?(trail.length?0:2):last?2:3;
    lines.forEach((line,l)=>line.classList.toggle('current-line',l===activeLine||(phase===0&&trail.length>0&&l===1)));
    cells.forEach((cell,c)=>cell.classList.toggle('stride-current',phase>0&&!last&&i===c));
  }

  function showObservation() {
    const {busy,failure,result}=runState();
    let message='';
    if (current && !busy && !failure && !result?.error && result?.source===current.source &&
        result.caseId===caseId && result.status==='Ran in GPGPU-Sim.') {
      const match=/^out = (\[[^\n]*\])$/.exec(result.output);
      let values;
      try { if(match) values=JSON.parse(match[1]); } catch { /* The Console retains the output. */ }
      const index=current.n===7 ? 6 : 7;
      message=Array.isArray(values) && values.length===current.n && values.every(Number.isFinite)
        ? strideObservation(current,values,index)
        : 'The output differs from the array format this visit model expects.';
      message=`${current.blocks} × ${current.width} launch, stride ${current.stride}. ${message}`;
    }
    if (observation.textContent!==message) observation.textContent=message;
    observation.hidden=!message;
  }

  function proposal() {
    const candidates=[...programs.values()].filter(p=>p.width===Number(widthMenu.value) &&
      p.rule===ruleMenu.value && p.kind===kindMenu.value);
    return candidates.find(p=>hostOnly(lastSource,p)) ?? candidates[0];
  }

  function hostOnly(source, next) {
    const open=splitProgram(source);
    return Boolean(open && open.kernel===splitProgram(next.source).kernel);
  }

  function preview() {
    const next=proposal();
    const changed=next && next.source!==lastSource;
    const lines = changed ? [
      `Launch ${next.launch}`,
      `stride = ${next.expression}`,
      ...(next.kind===current?.kind ? [] : next.kind==='count' ? ['Create a zero-filled int32 output.', 'Launch the separate count_visits kernel with cuda.atomic.add(out, i, 1).'] : ['Create the starter float32 output.', 'Launch the multiplication kernel.']),
    ] : ['Controls match the open Python.'];
    find('stride-preview').textContent=lines.join('\n');
    const scope=changed ? hostOnly(lastSource,next)?'This replaces only the open case’s program.': 'This replaces the open program and can change the shared kernel used by the starter cases.' : '';
    find('stride-scope').textContent=changed ? scope+(canApply()?' Undo preparation reopens the previous program.':' Wait for a confirmed save or use the recovery controls.') : '';
    applyButton.disabled=!changed || !canApply();
  }

  applyButton.onclick=async()=>{
    const next=proposal();
    if (!next || lastSource!==source() || !canApply()) return;
    if (await apply(next.source,hostOnly(lastSource,next)) && root.isConnected) {
      onApplied();
      if ([document.body,applyButton].includes(document.activeElement)) find('stride-preview').focus({preventScroll:true});
    }
  };

  function draw(p) {
    drawThreads(find('stride-blocks'),p.blocks,p.width,i=>i<p.n);
    const code=find('stride-code');
    code.replaceChildren();
    lines=renderPythonLines(`first = cuda.grid(1)\nstride = ${p.expression}\nfor i in range(first, n, stride):\n    ${p.kind==='count'?'cuda.atomic.add(out, i, 1)':'out[i] = values[i] * 2'}`,code);
    cells=p.model.counts.map((count,i)=>{
      const button=document.createElement('button'), caption=document.createElement('strong'), countLabel=document.createElement('small');
      button.type='button'; button.dataset.index=i; button.dataset.visits=count===0?'none':count>1?'repeated':'once';
      button.setAttribute('aria-label',`${i} ×${count} · Index ${i}, ${count} modeled ${count===1?'visit':'visits'}`);
      caption.textContent=i; countLabel.textContent=`×${count}`; button.append(caption," ",countLabel);
      return button;
    });
    find('stride-array').replaceChildren(...cells);
    const m=p.model;
    find('stride-counts').textContent=`${m.launched} launched · ${m.active} enter the loop · ${m.launched-m.active} skip it. ${m.missed} indices unvisited, ${m.once} visited once, ${m.repeated} visited more than once. ${m.total} modeled visits in total.`;
    chooseThread(p.n===7?7:3);
  }

  function update() {
    const text=source(), f=fixture();
    if (caseId!==f.id) programs=stridePrograms(starter(),f);
    if (caseId!==f.id || text!==lastSource) {
      caseId=f.id; lastSource=text; current=programs.get(text);
      find('stride-body').hidden=!current;
      find('stride-unavailable').hidden=Boolean(current);
      find('stride-context').textContent=current
        ? `Open Python · ${current.n} elements · ${current.blocks} blocks × ${current.width} threads · stride ${current.stride}. ${current.kind==='count'?'Visit counter':'Multiplication'}.`
        : `Starter case · ${f.label} · custom Python`;
      onPredictionContext(stridePrediction(current));
      if (current) draw(current);
      const widths=[...new Set([...programs.values()].map(v=>v.width))];
      widthMenu.replaceChildren(...widths.map(width=>new Option(width,width)));
      widthMenu.value=String(current?.width ?? f.threads[0]);
      ruleMenu.value=current?.rule ?? 'grid';
      kindMenu.value=current?.kind ?? 'multiply';
      find('stride-full-comparison').hidden=f.scalars.n!==35;
      find('stride-short-comparison').hidden=f.scalars.n!==7;
      find('stride-full-counter-task').hidden=f.scalars.n!==35;
      find('stride-short-counter-task').hidden=f.scalars.n!==7;
    }
    preview();
    showObservation();
  }

  for(const menu of [widthMenu,ruleMenu,kindMenu])menu.oninput=preview;
  update();
  return {update};
}
