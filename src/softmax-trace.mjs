import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {softmaxQuestion,softmaxVariant} from './guided-experiments.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';
import {visualSelection} from './visual-selection.mjs';
import {laneCount,softmaxRow,unshiftedRow} from './softmax-model.mjs';

const grid=(key,name)=>`<div id="soft-${key}" role="group" aria-label="${name}" class="soft-grid"></div>`;

export const softmaxMarkup=`<section class="value-trace softmax-trace" aria-labelledby="soft-title">
  <h2 id="soft-title">Turn a row of scores into probabilities</h2>
  <div id="softmax-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="soft-identity" role="status"></p>
  <div id="soft-model">
    <p>Softmax turns scores, also called logits, into probabilities. <code>exp</code> raises e to a score. Dividing each exponential by their sum is called normalization. This example expects a nonempty row of finite logits. NaN and infinity are outside that input domain.</p>
    ${grid('rows','Input rows')}
    <p>Choose a column to follow its score. Use the arrow keys to move within a grid.</p>
    ${grid('columns','Input columns and logits')}
    <p id="soft-shift-rule">The maximum shift subtracts the largest score in the selected row from each score. An exponential of zero is 1 (<code>exp(0) = 1</code>).</p>
    <p id="soft-question"></p>
    <details id="soft-reveal">
      <summary>Reveal the probabilities and trace the kernel</summary>
      <p>In exact arithmetic, the shift scales each exponential by the same factor. That factor cancels when you divide by their sum.</p>
      <p>For a nonempty row of finite logits, the shifted scores are nonpositive. The maximum shifts to zero, so its exponential is 1 and the denominator is positive. In FP32, a very negative difference can round to −Inf, and a very small exponential or probability can round to zero.</p>
      <p class="editor-note">The model uses FP32 rounding with JavaScript’s exponential. The table follows the selected column. The Console shows the compiled program’s output.</p>
      <p id="soft-normalization" aria-live="polite"></p>
      <table class="soft-table" aria-label="Selected columns in inner order"><thead><tr><th scope="col">Column</th><th scope="col">Score</th><th scope="col">Shifted</th><th scope="col">Exp</th><th scope="col">Probability</th></tr></thead><tbody id="soft-probabilities"></tbody></table>
      <details id="soft-raw-comparison">
        <summary>Compare the unshifted formula</summary>
        <p>This model ignores the open Python. In FP32, exp(1000) overflows to Inf and exp(−1000) rounds to zero. Inf divided by Inf and zero divided by zero produce NaN.</p>
        <p id="soft-raw" aria-live="polite"></p>
      </details>
      <h3>Follow the same row through a CUDA block</h3>
      <div class="worked-example">
        <pre class="worked-source" id="soft-code-panel" tabindex="0" aria-label="Worked softmax kernel and launch"><code id="softmax-code"></code></pre>
        ${workedToolbar('soft','Previous softmax step','Next softmax step')}
        <div class="worked-body">
          <div class="worked-explanations" id="soft-explanations"></div>
          <p id="soft-block"></p>
          <p>Choose a lane or scratch slot. Each lane starts at its own column index and advances by 32 columns. Each scratch cell shows rounded values before and after the step.</p>
          <div class="soft-trace-grids">
            <section><h4>Lanes</h4>${grid('lanes','Lanes in the selected block')}</section>
            <section><h4>Shared scratch</h4>${grid('scratch','Scratch slots before and after')}</section>
          </div>
          <p class="editor-note">A dashed lane has no input columns. An inset outline marks a contributing scratch slot.</p>
          <p id="soft-lane-note" aria-live="polite"></p>
          <p id="soft-scratch-note" aria-live="polite"></p>
        </div>
      </div>
    </details>
  </div>
</section>`;

export const softmaxPractical=`<ol id="soft-experiment">
  <li>Choose <strong>Extreme and equal logits</strong>. Predict which entries in row 0 are equal, then run. In main(), insert <code>print(result.sum(axis=1))</code> before <code>return result</code> and rerun. Compare both printed sums with 1.</li>
  <li>Keep that row-sum print. Replace both calls to <code>math.exp(values[row, col] - row_max)</code> with <code>math.exp(values[row, col])</code>. Add <code>print(np.isfinite(result).all())</code> after the sum print and before the return. Predict the flag and run. Inspect the actual nonfinite entries.</li>
  <li>Choose <strong>Two rows · 37 columns</strong>, then use <strong>Editor tools → Restore starter</strong>. Select Lane 0 in the trace. Follow columns 0 and 32 through the maximum and sum reductions, then run the stable program.</li>
  <li>For another check, add <code>values_host += np.float32(32)</code> immediately before <code>values = cuda.to_device(values_host)</code> in the restored 37-column case. Predict which probabilities change. Rerun and compare each row to the original within float32 rounding error.</li>
</ol>`;
export const softmaxConsole='<p id="soft-observed" role="status" hidden></p>';

const phases={
  seedMax:['Write lane maxima','Each lane finds a private maximum and writes it into its own shared scratch slot. All 32 lanes meet at the barrier.',
    'A lane with no columns contributes −Inf. The barrier makes every write available for the reduction.'],
  max:['Reduce the maximum','Each active lane compares its scratch value with a partner at the current distance. All 32 lanes reach the barrier.',
    'Each round halves the number of active lanes. After distance 1, scratch[0] has the row maximum.'],
  capture:['Save the maximum before reuse','Each lane copies scratch[0] into its private row_max. All 32 lanes reach an extra barrier.',
    'Every lane must finish reading the maximum before any lane overwrites scratch with its exponential sum.'],
  seedSum:['Write lane sums','Each lane sums the shifted exponentials for its columns, then overwrites its scratch slot. All 32 lanes reach the barrier.',
    'The lane uses its saved maximum. A lane with no columns writes zero, which leaves the block sum unchanged.'],
  sum:['Reduce the denominator','Each active lane adds a partner’s scratch value into its own. All 32 lanes reach the barrier.',
    'After distance 1, scratch[0] holds the denominator for the row.'],
  store:['Write probabilities','Each lane returns to its columns, recomputes their shifted exponentials, and divides by the denominator in scratch[0].',
    'The kernel stored only the partial sums in scratch. Each output uses the saved private maximum and the same shared denominator.'],
};

const fmt=(value,digits=5)=>{
  if(value===null)return '—';
  if(Number.isNaN(value))return 'NaN';
  if(!Number.isFinite(value))return value<0?'−Inf':'Inf';
  if(Number.isInteger(value))return String(value).replace('-','−');
  return (value!==0&&Math.abs(value)<.001?value.toExponential(Math.min(digits-1,3)):String(Number(value.toPrecision(digits)))).replaceAll('-','−');
};

export function parseSoftmaxOutput(output){
  try {
    const [line,...extra]=output.trim().split('\n');
    if(!line.startsWith('out = '))return null;
    const matrix=JSON.parse(line.slice(6).replace(/-?\b(?:nan|inf)\b/gi,token=>
      JSON.stringify(token.toLowerCase()==='nan'?'NaN':token.startsWith('-')?'-Inf':'Inf')));
    return {matrix,extra};
  } catch {return null;}
}

export function stableOutputMatches(matrix,fixture){
  const {rows,cols}=fixture.scalars;
  return Array.isArray(matrix)&&matrix.length===rows&&matrix.every((row,i)=>
    Array.isArray(row)&&row.length===cols&&row.every((value,j)=>Number.isFinite(value)&&value>=0&&
      Math.abs(value-fixture.expected[i*cols+j])<=2e-7+2e-6*fixture.expected[i*cols+j])&&
    Math.abs(row.reduce((sum,value)=>sum+value,0)-1)<=2e-6);
}

function buttons(root,count){
  const nodes=Array.from({length:count},(_,index)=>{
    const button=document.createElement('button');
    button.type='button';button.dataset.index=index;
    button.append(document.createElement('strong'),' ',document.createElement('small'));
    return button;
  });
  root.replaceChildren(...nodes);
  return nodes;
}

function label(button,title,value,context){
  button.children[0].textContent=title;
  button.children[1].textContent=value;
  button.setAttribute('aria-label',[title,value,context].filter(Boolean).join(' '));
}

export function mountSoftmax({find,lesson,fixture,starter,source,runState}){
  const get=id=>find('soft-'+id);
  const show=(id,value)=>{const el=get(id);if(el.textContent!==value)el.textContent=value;};
  const reveal=get('reveal'),panel=get('code-panel'),notes=get('explanations');
  notes.innerHTML=Object.entries(phases).map(([kind,[,what,why]])=>
    `<div class="worked-explanation" data-kind="${kind}" aria-hidden="true"><p><strong>What happens?</strong> ${what}</p><p><strong>Why?</strong> ${why}</p></div>`).join('');
  let config,knownCase,lastProgram,row=0,col=0,lane=0,scores,model,raw,stage,lines,active,columns;
  const rowTiles=buttons(get('rows'),2);
  const laneTiles=buttons(get('lanes'),laneCount);
  const slots=buttons(get('scratch'),laneCount);

  const rowSelection=visualSelection(get('rows'),index=>{row=index;drawRow();});
  const columnSelection=visualSelection(get('columns'),index=>{
    col=index;lane=index%laneCount;drawSelection();
  });
  function chooseLane(index){
    lane=index;
    if(model.visits[lane].length&&!model.visits[lane].includes(col))col=model.visits[lane][0];
    drawSelection();
  }
  const laneSelection=visualSelection(get('lanes'),chooseLane);
  const scratchSelection=visualSelection(get('scratch'),chooseLane);

  function scrollCode(){
    if(!panel.clientHeight||!active?.length)return;
    const bounds=panel.getBoundingClientRect();
    const first=active[0].getBoundingClientRect(),last=active.at(-1).getBoundingClientRect();
    if(first.top<bounds.top||last.bottom>bounds.bottom)panel.scrollTop+=first.top-bounds.top-7;
  }
  reveal.addEventListener('toggle',scrollCode);

  let highlight;
  const controller=mountSteps(reveal,[],index=>{
    stage=index;
    const kind=model.stages[index].kind;
    active=highlight[kind];
    for(const line of lines)line.classList.toggle('current-line',active.includes(line));
    for(const note of notes.children)note.setAttribute('aria-hidden',String(note.dataset.kind!==kind));
    scrollCode();drawSelection();
  });

  function drawRow(){
    const {cols}=config.scalars;
    scores=config.buffers.values.values.slice(row*cols,(row+1)*cols);
    model=softmaxRow(scores);raw=unshiftedRow(scores);
    columns.forEach((button,j)=>label(button,`Col ${j}`,fmt(scores[j]),`logit in row ${row}`));
    drawSelection();
  }

  function drawSelection(){
    rowSelection.refresh([row]);columnSelection.refresh([col]);laneSelection.refresh([lane]);scratchSelection.refresh([lane]);
    const count=scores.length;
    const question=count===5?`For row ${row}, which scores give an exponential of 1 after the maximum shift? Which columns will have equal probabilities?`:
      `For row ${row}, where will Lane 0 start and which column will it visit next?`;
    show('question',question);
    show('normalization',`Row ${row} maximum ${fmt(model.max)}. Denominator ${fmt(model.denominator)}. Column ${col} gives probability ${fmt(model.probabilities[col])}.`);
    show('raw',`For Row ${row}, Column ${col}, the unshifted exponential is ${fmt(raw.exp[col])}, the denominator is ${fmt(raw.denominator)}, and the quotient is ${fmt(raw.probabilities[col])}.`);
    const start=Math.max(0,Math.min(col-2,count-5));
    const rows=Array.from({length:Math.min(5,count)},(_,i)=>{
      const j=start+i,tr=document.createElement('tr');
      tr.dataset.selected=String(j===col);
      const key=document.createElement('th');key.scope='row';key.textContent=j;tr.append(key);
      for(const value of [scores[j],model.shifted[j],model.exp[j],model.probabilities[j]]){
        const td=document.createElement('td');td.textContent=fmt(value);tr.append(td);
      }
      return tr;
    });
    get('probabilities').replaceChildren(...rows);

    const {kind,distance,before,after}=model.stages[stage];
    const partner=lane<distance?lane+distance:null;
    show('block',`Block ${row} handles row ${row}. All 32 lanes participate in each barrier in this row.`);
    laneTiles.forEach((button,i)=>{
      const visited=model.visits[i];
      button.dataset.neutral=String(!visited.length);
      label(button,String(i),visited.join(', ')||'—',visited.length?`Lane ${i} visits columns ${visited.join(', ')}`:`Lane ${i} has no columns and still participates in the barriers`);
    });
    slots.forEach((button,i)=>{
      button.dataset.partner=String(partner===i);
      label(button,`Slot ${i}`,`${fmt(before[i],3)} → ${fmt(after[i],3)}`,`before ${fmt(before[i])}, after ${fmt(after[i])}${partner===i?', contributes to selected slot':''}`);
    });
    const visits=model.visits[lane];
    const visit=visits.length?`Lane ${lane} visits ${visits.length===1?'column':'columns'} ${visits.join(' and ')}.`:
      `Lane ${lane} has no columns. Its maximum contribution is −Inf and its sum contribution is zero.`;
    let detail=`Slot ${lane} goes from ${fmt(before[lane])} to ${fmt(after[lane])}.`;
    if(partner!==null)detail+=` Lane ${lane} ${kind==='max'?'compares with':'adds'} slot ${partner}, which holds ${fmt(before[partner])} before this step.`;
    else if(distance)detail+=' This lane keeps its scratch value at this distance and reaches the barrier.';
    if(kind==='capture')detail=`Lane ${lane} saves row_max = ${fmt(model.max)} privately. Shared scratch stays the same at the extra barrier.`;
    if(kind==='store')detail=`The shared denominator is ready in scratch[0] = ${fmt(model.denominator)}. ${visits.length?`Lane ${lane} recomputes the shifted exponential for each of its columns and writes the probabilities.`:`Lane ${lane} has no output columns to write.`}`;
    show('lane-note',visit);show('scratch-note',detail);
  }

  function draw(){
    const {cols}=config.scalars;
    if(knownCase!==config.id){knownCase=config.id;row=0;col=0;lane=0;}
    rowTiles.forEach((button,i)=>label(button,`Row ${i}`,''));
    columns=buttons(get('columns'),cols);
    const {kernel,host}=splitProgram(source());
    const launch=host.split('\n').find(line=>line.trim().startsWith('kernel[')).trim();
    const code=find('softmax-code');code.replaceChildren();
    lines=renderPythonLines(kernel.trimEnd()+'\n\n# Host launch\n'+launch,code);
    const lineAt=prefix=>lines.findIndex(line=>line.textContent.trim().startsWith(prefix));
    const range=(start,count)=>lines.slice(lineAt(start),lineAt(start)+count);
    highlight={
      seedMax:range('local_max = -math.inf',5),max:range('scratch[lane] = max',2),
      capture:range('row_max = scratch[0]',2),seedSum:range('local_sum = float32(0)',5),
      sum:range('scratch[lane] +=',2),store:range('out[row, col] =',1),
    };
    stage=0;drawRow();
    controller.setSteps(model.stages.map(({kind,distance})=>
      distance?`${phases[kind][0]} · distance ${distance}`:phases[kind][0]));
  }

  function update(){
    config=fixture();
    const program=source(),kind=softmaxVariant(program,starter()),stable=kind==='stable'||kind==='sums';
    const state=stable?(kind==='sums'?'Stable Python with row-sum print.':'Stable starter Python.'):
      kind?'Unshifted Python is open. Use Editor tools → Restore starter to see the stable trace.':
        'Custom Python is open. Use Editor tools → Restore starter to see the matching trace.';
    show('identity',`${config.label} · ${state}`);
    get('model').hidden=!stable;
    if(stable&&lastProgram!==program){lastProgram=program;draw();}
    if(!stable)lastProgram=undefined;
    find('prediction-prompt').textContent=softmaxQuestion(kind,lesson,config);

    const {busy,failure,result}=runState();
    const current=kind&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===config.id&&result.status==='Ran in GPGPU-Sim.';
    const parsed=current&&parseSoftmaxOutput(result.output);
    get('observed').hidden=!parsed;
    if(!parsed)return;
    if(stable){
      const totals=stableOutputMatches(parsed.matrix,config);
      show('observed',totals?'Both probability rows match the CPU reference within FP32 tolerance. Their sums are close to 1.':
        'The printed probabilities differ from the CPU reference. Inspect the Console.');
    } else {
      const count=Array.isArray(parsed.matrix)?parsed.matrix.flat().filter(value=>['NaN','Inf','-Inf'].includes(value)).length:0;
      const flag=parsed.extra.find(line=>line==='False'||line==='True');
      show('observed',`The unshifted run printed ${count} nonfinite probabilities.${flag?` The finiteness flag was ${flag}.`:''}`);
    }
  }
  update();
  return {update};
}
