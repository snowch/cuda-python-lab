import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {caseQuestion,edits,variant} from './guided-experiments.mjs';
import {visualSelection} from './visual-selection.mjs';
import {classifyHistogramOutput,histogramMapping,histogramReference,scheduleAction,startSchedule} from './histogram-model.mjs';

const [atomicLine,plainLine] = edits.plain;
const threadNames = ['A','B'];
const actionLabels = {read:'Read + add',write:'Write',add:'Atomic add'};

export const histogramMarkup = `<section class="value-trace histogram-trace" aria-labelledby="histogram-map-title">
  <h2 id="histogram-map-title">Which counter does each thread increment?</h2>
  <div id="histogram-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="histogram-identity" role="status"></p>
  <div id="histogram-map">
    <p>The host starts each run with four zeroed counters in <code>counts</code> and launches two blocks of 16 threads. Each thread uses <code>cuda.grid(1)</code> to find its global index <code>i</code> and read one token. The token’s value selects the counter to increment. A counter and its category are called a <strong>bin</strong>.</p>
    <div class="worked-example">
      <pre class="worked-source" tabindex="0" aria-label="Worked histogram kernel and launch"><code id="histogram-code"></code></pre>
      <div class="worked-body">
        <p id="histogram-instructions">Select a token to find its bin, or select a bin to find all tokens that target it. Use the arrow keys within either group.</p>
        <div id="histogram-tokens" class="logical-tiles" role="group" aria-label="Input tokens" aria-describedby="histogram-instructions"></div>
        <div id="histogram-bins" class="logical-tiles histogram-bins" role="group" aria-label="Expected bin counts"></div>
        <p id="histogram-selection" aria-live="polite"></p>
        <p id="histogram-reference"></p>
      </div>
    </div>
  </div>

  <h2 id="histogram-schedule-title">Can two increments leave a count of one?</h2>
  <p>Threads read distinct input elements but can update the same bin. <strong>Contention</strong> occurs when multiple operations target the same location. With a plain increment, each thread reads the counter, adds one to its own copy, then writes that copy to the shared counter.</p>
  <p>Suppose both threads read zero before either writes. Predict the final count, then try the actions below.</p>
  <details><summary>Check your prediction</summary><p>Both threads compute one and write it to the same counter. The second write stores the same value as the first. One increment disappears. That is a <strong>lost update</strong>.</p></details>
  <div class="worked-example histogram-schedule" aria-labelledby="histogram-schedule-title">
    <p class="histogram-mode-note">Hypothetical model of two threads updating bin 2. The actions you choose set the order.</p>
    <pre class="worked-source" tabindex="0" aria-label="Modelled update"><code id="histogram-schedule-code"><span class="worked-line" data-phase="read">local = counts[2] + 1</span><span class="worked-line" data-phase="write">counts[2] = local</span><span class="worked-line" data-phase="add" hidden>cuda.atomic.add(counts, 2, 1)</span></code></pre>
    <div class="worked-body">
      <div class="histogram-controls" role="group" aria-label="Update operation">
        <button class="button" type="button" id="histogram-plain" aria-pressed="true">Plain increment</button>
        <button class="button" type="button" id="histogram-atomic" aria-pressed="false">Atomic add</button>
        <button class="button" type="button" id="histogram-reset">Reset schedule</button>
      </div>
      <div class="histogram-counter">Shared counter <code>counts[2]</code> <strong id="histogram-counter">0</strong></div>
      <div id="histogram-threads" class="histogram-threads">
        ${threadNames.map((name,index)=>`<section class="logical-block" aria-labelledby="histogram-thread-${index}">
          <h3 id="histogram-thread-${index}">Thread ${name}</h3>
          <p class="histogram-local">Local copy <strong id="histogram-local-${index}"></strong></p>
          <div class="histogram-actions">
            ${Object.entries(actionLabels).map(([action,label])=>`<button class="button" type="button" data-thread="${index}" data-action="${action}" aria-label="${label}, Thread ${name}" aria-describedby="histogram-next-${index}">${label}</button>`).join('')}
          </div>
          <p id="histogram-next-${index}"></p>
        </section>`).join('')}
      </div>
      <div class="histogram-feedback" role="status" aria-atomic="true">
        <p><strong>What happened</strong> <span id="histogram-what"></span></p>
        <p><strong>Why it matters</strong> <span id="histogram-why"></span></p>
      </div>
    </div>
  </div>
  <p>An atomic addition reads, adds, and writes as one indivisible update to its bin. Either thread can go first. The operation needs no block-wide wait and threads can still work on other bins. The plain increments have a <strong>data race</strong> because the threads can update the same bin without coordination. Use the simulator below to observe a full kernel run.</p>
</section>`;

export const histogramPractical = `<div id="histogram-experiment">
  <ol>
    <li>With the starter’s atomic add, choose <strong>Balanced destinations</strong>. Predict the four counts and their total, then select <strong>Run</strong> and compare with the Console.</li>
    <li>Choose <strong>All tokens route to 2</strong>. Which bin receives every increment? Predict the counts and run again.</li>
    <li>In the two-thread model above, choose Plain increment, read and add in both threads before either writes, then write both local copies. Compare with two separate Atomic add actions. Keep <strong>All tokens route to 2</strong>. In <strong>Editor tools → Show target line</strong>, find the atomic add and replace that line, keeping its indentation, with <code>${plainLine}</code>. Predict which bin could lose updates, not a specific count. Run and record the actual four counts and total in your case notes. Repeat if desired; a single observed result does not establish every possible order.</li>
    <li>Put back <code>${atomicLine}</code> and rerun. Predict the corrected counts from the inputs, compare all four counts and their total with the plain runs. Explain how both plain threads could write the same new value, even if your runs all counted every token.</li>
  </ol>
  <p class="editor-note">The two-thread schedule is a chosen model; the Console shows one actual functional run. Neither measures hardware contention time.</p>
  <details><summary>Try a new set of tokens</summary><p>For [2, 0, 2, 3, 0, 2], predict all four counts and their total with atomic add. Which bins can receive competing updates?</p><details><summary>Check your reasoning</summary><p>[2, 0, 3, 1], total 6. Bins 0 and 2 have multiple writers.</p></details></details>
</div>`;

export const histogramConsole = '<p id="histogram-observed" role="status" hidden></p>';

function drawTiles(root, descriptions) {
  root.replaceChildren(...descriptions.map(({label,value,description},index)=>{
    const button=document.createElement('button'),title=document.createElement('small'),number=document.createElement('strong');
    button.type='button';
    button.dataset.index=index;
    title.textContent=label;
    number.textContent=value;
    button.setAttribute('aria-label',`${label} ${value}. ${description}`);
    button.append(title,' ',number);
    return button;
  }));
}

function mountSchedule(find, show) {
  let schedule=startSchedule();
  const buttons=[...find('histogram-threads').querySelectorAll('button[data-action]')];
  const lines=[...find('histogram-schedule-code').children];
  function render() {
    const {atomic,counter,threads,history}=schedule;
    const last=history.at(-1);
    show('histogram-counter',String(counter));
    find('histogram-plain').setAttribute('aria-pressed',String(!atomic));
    find('histogram-atomic').setAttribute('aria-pressed',String(atomic));
    lines.forEach(line=>{
      line.hidden=(line.dataset.phase==='add')!==atomic;
      line.classList.toggle('current-line',line.dataset.phase===last?.action);
    });
    threads.forEach(({next,local},index)=>{
      show(`histogram-local-${index}`,atomic?'none':String(local ?? 'unset'));
      show(`histogram-next-${index}`,next==='read'?'Read before writing.':next==='write'?'Write the local copy.':next==='add'?'One indivisible update.':'Thread finished.');
    });
    for(const button of buttons){
      const {action,thread}=button.dataset;
      button.hidden=(action==='add')!==atomic;
      button.setAttribute('aria-disabled',String(threads[Number(thread)].next!==action));
    }
    let what='Both threads are ready. The counter starts at zero.';
    let why=atomic?'Choose either thread’s atomic add.':'Choose which thread reads first.';
    if(last) {
      const name=threadNames[last.index];
      if(last.action==='read'){
        what=`Thread ${name} read ${last.before} and computed ${last.local} locally. The counter stayed at ${counter}.`;
        why='Only a write changes the shared counter.';
      } else if(last.action==='write'){
        what=`Thread ${name} wrote ${last.local}. The counter was ${last.before} and is now ${counter}.`;
        why=counter===last.before?'This write reused the same count. One increment was lost.':'This write stored the value the thread calculated earlier.';
      } else {
        what=`Thread ${name} updated the counter from ${last.before} to ${counter}.`;
        why='The other thread’s atomic add to this bin takes effect before or after this update.';
      }
      if(threads.every(thread=>thread.next===null)){
        why=counter===1?'Both threads used the same starting value. One increment was lost.':
          atomic?'Both atomic adds counted. Either thread could have gone first.':
          'Both increments counted in this order. Reset and try both reads before either write.';
      }
    }
    show('histogram-what',what);
    show('histogram-why',why);
  }
  function reset(atomic) {
    schedule=startSchedule(atomic);
    render();
  }
  find('histogram-plain').onclick=()=>{if(schedule.atomic)reset(false);};
  find('histogram-atomic').onclick=()=>{if(!schedule.atomic)reset(true);};
  find('histogram-reset').onclick=()=>reset(schedule.atomic);
  for(const button of buttons){
    button.onclick=()=>{
      const next = scheduleAction(schedule,Number(button.dataset.thread),button.dataset.action);
      if(next===schedule)return;
      schedule=next;
      render();
    };
  }
  render();
}

export function mountHistogram({find,lesson,fixture,starter,source,runState}) {
  const tokenRoot=find('histogram-tokens'),binRoot=find('histogram-bins');
  const show=(id,text)=>{const element=find(id);if(element.textContent!==text)element.textContent=text;};
  let mapping, selectedToken=0, selectedBin, identity, caseId;
  const tokenSelection=visualSelection(tokenRoot,index=>{selectedToken=index;selectedBin=undefined;showSelection();});
  const binSelection=visualSelection(binRoot,index=>{selectedBin=index;selectedToken=undefined;showSelection();});
  mountSchedule(find,show);

  function showSelection() {
    const token=mapping.threads[selectedToken];
    const bin=token?.bin ?? selectedBin;
    const indices=mapping.bins[bin];
    tokenSelection.refresh(token?[token.index]:indices);
    binSelection.refresh([bin]);
    show('histogram-selection',token
      ? `Thread ${token.index} (block ${token.block}, lane ${token.lane}) reads tokens[${token.index}] = ${bin} and targets counts[${bin}].`
      : `Bin ${bin} is targeted by ${indices.length} ${indices.length===1?'thread':'threads'}. Input indices ${indices.length?indices.join(', '):'none'}.`);
  }
  function update() {
    const f=fixture(), program=source(), original=starter();
    const atomic=program===original, plain=program===variant(original,['plain']);
    const known=atomic||plain;
    show('histogram-identity',f.label+(known?atomic?' · Atomic add':' · Plain increment':' · Edited program. The token map is available for the starter and the plain-increment edit.'));
    find('histogram-map').hidden=!known;
    const tokens=f.buffers.tokens.values;
    const binCount=f.buffers.counts.values.length;
    const reference=histogramReference(tokens,binCount);
    if(known&&caseId!==f.id){
      mapping=histogramMapping(tokens,binCount,f.threads[0]);
      drawTiles(tokenRoot,mapping.threads.map(({index,bin,block,lane})=>({
        label:`i ${index}`,value:bin,description:`Token value. Thread ${index}, block ${block}, lane ${lane}, targets bin ${bin}.`,
      })));
      drawTiles(binRoot,reference.counts.map((count,bin)=>({
        label:`Bin ${bin}`,value:count,description:`${count} expected increments.`,
      })));
      selectedToken=0;
      selectedBin=undefined;
      caseId=f.id;
      showSelection();
    }
    if(known&&identity!==`${f.id}/${atomic}`){
      const code=find('histogram-code');
      const parts=splitProgram(program);
      const launch=parts.host.split('\n').find(line=>line.trim().startsWith('kernel[')).trim();
      const shown=parts.kernel.trimEnd()+'\n\n# Host launch\n'+launch;
      code.replaceChildren();
      renderPythonLines(shown,code);
      for(const line of code.children)line.classList.toggle('current-line',line.textContent.trim()===(atomic?atomicLine:plainLine));
      show('histogram-reference',`Expected counts if every increment is counted [${reference.counts.join(', ')}]. Total ${reference.total} tokens.`);
      identity=`${f.id}/${atomic}`;
    }
    if(!known)identity=undefined;
    show('prediction-prompt',plain?'Which bins may lose updates with plain increments? Record the actual four counts and total after Run; no single result is guaranteed. What should the atomic version print?':atomic?'Predict the four atomic counts and their total from the current tokens.':'What do you expect your edited program to print?');
    const {busy,failure,result}=runState();
    const observation=known&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.'
      ? classifyHistogramOutput(result.output,reference,atomic):null;
    find('histogram-observed').hidden=!observation;
    if(!observation)return;
    const {counts,total,matches,valid}=observation;
    const countMessage=`Observed [${counts.join(', ')}], total ${total}. `;
    const explanation=!valid?'The output is outside the counts expected for this experiment. Inspect the Console.'
      : atomic?'The four counts match the CPU reference.'
      : matches?'This run matches the CPU reference. A race can still lose increments in a different order, even after repeated matches.'
      : `${reference.total-total} increments are missing from the CPU total. The count can depend on the order of reads and writes.`;
    show('histogram-observed',countMessage+explanation);
  }
  update();
  return {update};
}
