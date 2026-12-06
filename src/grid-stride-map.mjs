import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {strideEvidenceIndex, strideObservation, stridePrediction, stridePrograms, gridStep, visitsForLaunch} from './grid-stride-model.mjs';
import {visualSelection,drawThreads} from './visual-selection.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';

export const strideMarkup = (diagnostics=false) => `<section class="value-trace stride-map" aria-labelledby="trace-title">
  <header>
    <h2 id="trace-title" tabindex="-1">One thread, several indices</h2>
    <p>When there are more elements than threads, each thread starts at its global index and advances by the <strong>stride</strong> (the distance between successive indices). The grid stride is the total number of launched threads.</p>
    <p><code>cuda.gridDim.x</code> counts blocks; <code>cuda.blockDim.x</code> counts threads per block. Their product is the grid stride. <code>n</code> is the array length.</p>
  </header>
  <p id="stride-context">${diagnostics?"":"Fixed worked example · 9 elements · 2 blocks × 2 threads · stride 4"}</p>
  ${diagnostics?'<p id="stride-unavailable" hidden>The map covers the supplied programs. You can still predict and run your own code.</p>':""}
  <div id="stride-body" class="worked-example">
    <div class="stride-worked">
      <pre class="worked-source" tabindex="0" aria-label="Loop in the ${diagnostics?"open Python":"fixed example"}"><code id="stride-code"></code></pre>
      ${diagnostics ? `${workedToolbar('stride','Previous visit','Next visit')}
      <div class="worked-body">
        <div class="foundation-explanation" aria-live="polite" aria-atomic="true">
          <div class="explanation-row"><strong>What</strong><p id="stride-equation"></p></div>
          <div class="explanation-row"><strong>Why</strong><p id="stride-guard"></p></div>
        </div>
        <p id="stride-trail"></p>
        <p class="foundation-hint">Select thread 0 and use Next to follow its loop. Select any index to see which thread visits it. Arrow keys move between tiles.</p>
        <div class="logical-map-pair"><div><h3>Threads</h3><div id="stride-blocks" role="group" aria-label="Launch grid by block"></div></div>
        <div><h3>Predicted total visits · all threads</h3>
        <p id="stride-counts" class="foundation-stat"></p>
        <p class="editor-note">Outline = selected path · underline = current visit · number = predicted visit count</p>
        <div id="stride-array" class="stride-array logical-tiles" role="group" aria-label="Inspect modeled visits by array index"></div>
        <p id="stride-owners" aria-live="polite" aria-atomic="true"></p>
        <ul id="stride-owner-paths"></ul></div></div>
      </div>` : `<div class="worked-body stride-path-body">
        <table class="stride-path-table" aria-label="Calculated thread paths"><thead><tr><th scope="col">Global thread</th><th scope="col">Visited indices</th></tr></thead><tbody id="stride-paths"></tbody></table>
        <p id="stride-stop"></p>
        <p id="stride-counts" class="foundation-stat"></p>
        <p class="editor-note">Fixed example, calculated from the starter code. Editing Python below does not change it.</p>
      </div>`}
    </div>
  </div>
</section>`;

export const stridePractical = (diagnostics=false) => `<div id="stride-proposal">
      ${diagnostics ? `<p id="stride-core-task">Predict which positions thread 1 visits and what it writes. Run and check those positions in the Console.</p>
      <div class="experiment-actions" id="stride-guided-main">
        <button type="button" class="button" data-stride-prepare="multiply-grid"><strong>Multiply by two</strong><small id="stride-correct-label">Use the total launched thread count as the stride</small></button>
      </div>
      <p class="editor-note" id="stride-preparation-note">Preparing updates Python and the visit map. Only Run produces new Console output.</p>` : `<ol class="stride-exercises">
        <li id="stride-core-task"><strong>Run the starter.</strong> With <code>kernel[2, 2]</code>, predict the values global thread 1 writes. Run and check those values.</li>
        <li id="stride-change-launch"><strong>Use fewer threads.</strong> Predict the stride and thread 1's new indices. In <code>main()</code>, change only <code>kernel[2, 2]</code> to <code>kernel[2, 1]</code>. Run again. Does the output change? Explain why or why not.</li>
      </ol>`}
      <p id="stride-guided-scope" class="editor-note" role="status" hidden></p>
      ${diagnostics ? `<details class="inspector-supplement" id="stride-diagnose">
        <summary>What if threads overlap?</summary>
        <p id="stride-overlap-note">Using the block width instead of the total thread count can give two threads the same index. Unordered writes to the same index are a <strong>race</strong>, even if the values agree.</p>
        <p id="stride-counter-note">Count visits uses a separate kernel and zero-filled counters. An <strong>atomic increment</strong> adds one without losing additions made by other threads. This measures visits, not the original multiplication.</p>
        <div class="experiment-actions">
          <button type="button" class="button" data-stride-prepare="count-block"><strong>Count visits · stride = block width</strong><small>Use only threads per block as the stride</small></button>
          <button type="button" class="button" data-stride-prepare="count-grid"><strong>Count visits · stride = grid width</strong><small>Use all launched threads as the stride</small></button>
        </div>
        <p>Choose the block-width counter, predict <code id="stride-counter-index"></code> and Run. Choose the grid-width counter, predict the same element and Run again. Compare the printed counts.</p>
      </details>
      <details class="inspector-supplement" id="stride-more-config"><summary>Optional · explore other configurations</summary>
      <p id="stride-full-comparison" hidden>For 35 elements, compare 4 and 8 threads per block. Does the multiplication result change?</p>
      <p id="stride-short-comparison" hidden>For 7 elements, which launched threads enter the loop?</p>
      <p id="stride-full-counter-task" hidden>Compare the counter at out[7] for both stride rules.</p>
      <p id="stride-short-counter-task" hidden>Compare the counter at out[6] for both stride rules.</p>
      <div class="map-selectors">
        <label>Threads per block<select id="stride-width"></select></label>
        <label>Stride rule<select id="stride-rule"><option value="grid">All launched threads</option><option value="block">Threads per block</option></select></label>
        <label>Kernel to launch<select id="stride-kind"><option value="multiply">Multiply by two</option><option value="count">Count visits</option></select></label>
      </div>
      <pre id="stride-preview" tabindex="0" aria-label="Proposed Python changes"></pre>
      <p id="stride-scope" role="status" tabindex="-1"></p>
      <button type="button" class="button" id="stride-apply">Apply changes to Python</button>
      <p>Check the preview before applying a change. Write your prediction, then use <strong>Run</strong> below.</p>
      </details>` : ""}
      ${diagnostics ? `<details id="stride-transfer-check"><summary>Check your understanding · a new launch</summary>
        <p>With 3 blocks of 4 threads and 17 elements, what does global thread 5 visit with the correct stride? If the stride were 4, which other thread could also reach index 5?</p>
        <details><summary>Check your reasoning</summary><p>The correct stride is 12; thread 5 visits only 5 because 17 is outside the array. With stride 4, thread 1 also visits 5. Restoring the total launched thread count separates the visits.</p></details>
      </details>` : ""}
    </div>`;

export function mountGridStride({root,practical,observation,starter,fixture,source,runState,canApply,apply,onApplied,reveal,onPredictionContext,undoControl,reviewUndo}) {
  const find=id=>root.querySelector('#'+id) ?? practical.querySelector('#'+id) ?? root.closest('article').querySelector('#'+id);
  const widthMenu=find('stride-width'), ruleMenu=find('stride-rule'), kindMenu=find('stride-kind');
  const applyButton=find('stride-apply'), interactive=Boolean(find('stride-blocks'));
  let current, programs, lastSource, caseId, selection, phase, lines, cells;

  const controller = interactive ? mountSteps(root,[],i=>{
    phase=i;
    if (current) renderStep();
  }) : null;

  const threads=interactive ? visualSelection(find('stride-blocks'),chooseThread) : null;
  const array=interactive ? visualSelection(find('stride-array'),showCell) : null;
  function chooseThread(index) {
    selection={kind:'thread',index};
    const thread=current.model.threads[index],trail=thread.visits;
    threads.refresh([index]);array.refresh(trail);
    find('stride-owners').textContent=trail.length?`Thread ${index} planned visits: ${trail.join(" → ")} → ${trail.at(-1)+current.stride} (stop).`:'This thread visits no array index.';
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
    find('stride-guard').textContent=visitors.length?'Highlighted threads reach this index. Select a thread to follow its loop.':'No launched thread reaches this index.';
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
    find('stride-equation').textContent=`${phase===0?"first = "+t.first+", stride = "+p.stride : "Next index: "+expression}.`;
    const operation=p.kind==='count'?`Add one to out[${i}].`:`Write 2 × ${p.inputs[i]} = ${p.inputs[i]*2} to out[${i}].`;
    find('stride-guard').textContent=i>=p.n
      ? `${i} < ${p.n} is false. This thread stops without accessing index ${i}.`
      : phase===0?`Stride ${p.stride} is the ${p.rule==='grid'?`number of launched threads (${p.blocks} × ${p.width})`:`width of one block (${p.width})`}. Advance to check ${i} < ${p.n}.`
      : `${i} < ${p.n} is true. ${operation}`;
    const soFar=trail.slice(0,phase);
    find('stride-trail').textContent=soFar.length?`Selected thread visits so far: ${soFar.join(', ')}.`:'Selected thread has not visited an index yet.';
    const activeLine=phase===0?(trail.length?0:2):last?2:3;
    lines.forEach((line,l)=>line.classList.toggle('current-line',l===activeLine||(phase===0&&trail.length>0&&l===1)));
    cells.forEach((cell,c)=>cell.classList.toggle('stride-current',phase>0&&!last&&i===c));
  }

  function showObservation() {
    const {busy,failure,cancelled,result}=runState();
    let message='';
    if (current && !busy && !failure && !cancelled && !result?.error && result?.source===current.source &&
        result.caseId===caseId && result.status==='Ran in GPGPU-Sim.') {
      const match=/^out = (\[[^\n]*\])$/.exec(result.output);
      let values;
      try { if(match) values=JSON.parse(match[1]); } catch { /* The Console retains the output. */ }
      const index=strideEvidenceIndex(current.n);
      message=Array.isArray(values) && values.length===current.n && values.every(Number.isFinite)
        ? strideObservation(current,values,index)
        : 'The output differs from the array format this visit model expects.';
      if(!widthMenu && current.kind==='multiply' && current.rule==='grid' && Array.isArray(values) && values.length===current.n && values.every(Number.isFinite)){
        const mismatch=values.findIndex((v,i)=>v!==current.inputs[i]*2);
        message=mismatch<0?`All ${current.n} printed values are twice their inputs. With stride ${current.stride}, the source gives thread 1 indices ${current.model.threads[1]?.visits.join(", ")||"none"}.`:`out[${mismatch}] is ${values[mismatch]}; twice its input is ${current.inputs[mismatch]*2}.`;
      } else message=`${current.blocks} × ${current.width} launch, stride ${current.stride}. ${message}`;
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
    if(widthMenu){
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
    const sharedEdit=!current||current.sharedRule==='block';
    const savedDiagnostic=!current || current.kind!=='multiply' || current.rule!=='grid';
    find('stride-guided-scope').hidden=interactive?!sharedEdit:!savedDiagnostic;
    find('stride-guided-scope').textContent=interactive?(sharedEdit?'Preparing a supplied program can replace the shared kernel across cases. Undo preparation restores the previous program.':''):(savedDiagnostic?'Your edited program is open. Use Editor tools → Restore starter to follow the starter exercise.':'');
    for(const button of practical.querySelectorAll('[data-stride-prepare]')){
      const [kind,rule]=button.dataset.stridePrepare.split('-');
      const active=current?.kind===kind&&current?.rule===rule&&current?.width===fixture().threads[0];
      button.setAttribute('aria-pressed',String(Boolean(active)));button.disabled=!canApply()&&!active;
    }
  }

  if(applyButton)applyButton.onclick=async()=>{
    const next=proposal();
    if (!next || lastSource!==source() || !canApply()) return;
    if (await apply(next.source,hostOnly(lastSource,next)) && root.isConnected) {
      onApplied();
      if ([document.body,applyButton].includes(document.activeElement)) find('stride-preview').focus({preventScroll:true});
    }
  };

  for(const button of practical.querySelectorAll('[data-stride-prepare]'))button.onclick=async()=>{
    const [kind,rule]=button.dataset.stridePrepare.split('-');
    const candidates=[...programs.values()].filter(p=>p.kind===kind&&p.rule===rule&&p.width===fixture().threads[0]);
    const next=candidates.find(p=>hostOnly(lastSource,p))??candidates[0];
    if(!next||next.source===lastSource||lastSource!==source()||!canApply())return;
    const anchor=button.getBoundingClientRect().top;
    if(await apply(next.source,hostOnly(lastSource,next))&&root.isConnected){onApplied();button.focus({preventScroll:true});window.scrollBy(0,button.getBoundingClientRect().top-anchor);}
  };
  function draw(p,preserveSelection=false) {
    const code=find('stride-code');
    code.replaceChildren();
    lines=renderPythonLines(`first = cuda.grid(1)\nstride = ${p.expression}\nfor i in range(first, n, stride):\n    ${p.kind==='count'?'cuda.atomic.add(out, i, 1)':'out[i] = values[i] * 2'}`,code);
    if(!interactive){
      const body=find('stride-paths');
      body.replaceChildren(...p.model.threads.map(thread=>{
        const row=document.createElement('tr'),label=document.createElement('th'),values=document.createElement('td'),path=document.createElement('span');
        label.scope='row';label.textContent='Thread '+thread.first;row.dataset.thread=String(thread.first);
        path.className='stride-path';values.setAttribute('aria-label',thread.visits.length?'Indices '+thread.visits.join(', '):'No valid indices');
        if(!thread.visits.length){path.textContent='No valid indices';}
        else for(const [i,index] of thread.visits.entries()){
          if(i){const arrow=document.createElement('span');arrow.className='stride-path-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='→';path.append(arrow);}
          const cell=document.createElement('span');cell.className='stride-path-index';cell.dataset.index=String(index);cell.textContent=String(index);path.append(cell);
        }
        values.append(path);row.append(label,values);return row;
      }));
      const trail=p.model.threads[0].visits, next=trail.length?trail.at(-1)+p.stride:0;
      find('stride-stop').textContent=trail.length?`Thread 0 stops before index ${next}, outside the ${p.n}-element array.`:'Thread 0 starts outside the array.';
      const {once,missed,repeated}=p.model;
      find('stride-counts').textContent=once===p.n?`All ${p.n} indices are visited exactly once.`:`${once} indices visited once · ${missed} missed · ${repeated} visited by multiple threads.`;
      return;
    }
    drawThreads(find('stride-blocks'),p.blocks,p.width,i=>i<p.n);
    cells=p.model.counts.map((count,i)=>{
      const button=document.createElement('button'), caption=document.createElement('strong'), countLabel=document.createElement('small');
      button.type='button'; button.dataset.index=i; button.dataset.visits=count===0?'none':count>1?'repeated':'once';
      button.setAttribute('aria-label',`${i} ×${count} · Index ${i}, ${count} modeled ${count===1?'visit':'visits'}`);
      caption.textContent=i; countLabel.textContent=count+" visit"+(count===1?"":"s"); button.append(caption," ",countLabel);
      return button;
    });
    find('stride-array').replaceChildren(...cells);
    const m=p.model;
    find('stride-counts').textContent=`${m.launched} threads · ${m.once} indices visited once${m.missed?" · "+m.missed+" unvisited":""}${m.repeated?" · "+m.repeated+" overlap":""}${m.launched-m.active?" · "+(m.launched-m.active)+" threads skip":""}.`;
    if(preserveSelection&&selection?.kind==='thread'&&selection.index<p.model.threads.length)chooseThread(selection.index);
    else if(preserveSelection&&selection?.kind==='element'&&selection.index<p.n)showCell(selection.index);
    else chooseThread(p.n===9?0:p.n===7?7:3);
  }

  if(!interactive&&!root.classList.contains('relationship-example'))draw({n:9,blocks:2,width:2,stride:4,expression:gridStep,kind:'multiply',model:visitsForLaunch(9,2,2,4)});

  function update() {
    const text=source(), f=fixture();
    const sameCase=caseId===f.id;
    if (!sameCase) programs=stridePrograms(starter(),f);
    if (caseId!==f.id || text!==lastSource) {
      caseId=f.id; lastSource=text; current=programs.get(text);
      if(interactive){
      find('stride-body').hidden=!current;
      find('stride-unavailable').hidden=Boolean(current);
      find('stride-context').textContent=current
        ? `${interactive?"Open Python · ":""}${current.n} elements · ${current.blocks} blocks × ${current.width} threads · stride ${current.stride}${interactive||current.kind==="count"?". "+(current.kind==="count"?"Visit counter":"Multiplication")+".":""}`
        : `Starter case · ${f.label} · custom Python`;
      if (current) draw(current,sameCase);}
      onPredictionContext(interactive?stridePrediction(current):{question:'What will the loop write? How does changing the launch change the indices each thread visits?',evidence:''});
      if(widthMenu){const widths=[...new Set([...programs.values()].map(v=>v.width))];
      widthMenu.replaceChildren(...widths.map(width=>new Option(width,width)));
      widthMenu.value=String(current?.width ?? f.threads[0]);
      ruleMenu.value=current?.rule ?? 'grid';
      kindMenu.value=current?.kind ?? 'multiply';
      const short=f.scalars.n===7;
      const overlap=find('stride-overlap-note');
      overlap.textContent=short?'In this short array, even the block-width stride is larger than the last index, so no two threads visit the same position. Compare both counters.':'Using the block width instead of the total thread count can give two threads the same index. Unordered writes to the same index are a race, even if the values agree.';
      practical.querySelector('[data-stride-prepare="count-block"] strong').textContent='Count visits · stride '+f.threads[0];
      practical.querySelector('[data-stride-prepare="count-grid"] strong').textContent='Count visits · stride '+f.blocks[0]*f.threads[0];
      find('stride-counter-index').textContent='out['+strideEvidenceIndex(f.scalars.n)+']';

      find('stride-full-comparison').hidden=f.scalars.n!==35;
      find('stride-short-comparison').hidden=f.scalars.n!==7;
      find('stride-full-counter-task').hidden=f.scalars.n!==35;
      find('stride-short-counter-task').hidden=f.scalars.n!==7;}
      if(interactive)find('stride-correct-label').textContent=f.scalars.n+' elements · '+f.blocks[0]+' blocks × '+f.threads[0]+' threads';
      if(!interactive){
        const exercise=find('stride-core-task'),change=find('stride-change-launch');
        const standard=f.scalars.n===9;
        exercise.hidden=!standard;change.hidden=!standard;
        // Keep both instructions stable as the learner edits the launch.
      }
    }
    preview();
    showObservation();
  }

  for(const menu of [widthMenu,ruleMenu,kindMenu])if(menu)menu.oninput=preview;
  update();
  return {update};
}
