import {fusionQuestion,fusionVariant} from './guided-experiments.mjs';
import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {visualSelection} from './visual-selection.mjs';

export const fusionMarkup=`<section class="value-trace fusion-trace" aria-labelledby="fusion-title">
  <h2 id="fusion-title">Follow one thread's intermediate value</h2>
  <p>Compare <strong>8 values · store temporary</strong> with <strong>8 values · keep local</strong>. Each launches one kernel. The host creates and copies a temporary array in both programs, even when the kernel skips it. The 13-value case shows the bounds guard.</p>
  <div id="fusion-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="fusion-identity" role="status"></p>
  <div id="fusion-model">
    <pre class="worked-source" tabindex="0" aria-label="Current fusion kernel"><code id="fusion-code"></code></pre>
    <p>Select a launched thread to follow its input, temporary path and output. Count array operations requested by the source.</p>
    <div id="fusion-threads" class="precision-threads" role="group" aria-label="Select a launched thread"></div>
    <p id="fusion-path" role="status"></p>
    <div class="table-scroll" tabindex="0" role="region" aria-label="Source-level array access counts"><table>
    <thead><tr><th scope="col">Array</th><th scope="col">Reads</th><th scope="col">Writes</th></tr></thead>
    <tbody id="fusion-counts"></tbody></table></div>
    <p id="fusion-total"></p>
    <p class="editor-note">These counts exclude allocation, copies and cache behavior. The simulator Console reports the executed program's values; neither measures physical traffic or GPU speed.</p>
  </div>
</section>`;

export const fusionPractical=`<ol id="fusion-experiment">
  <li>Run <strong>8 values · store temporary</strong>. Predict the output from x and y and count the array reads and writes.</li>
  <li>Run <strong>8 values · keep local</strong>. Compare every output and count the requests avoided. The host still creates temp.</li>
  <li>Return to Store temporary. Change <code>if use_temp:</code> to <code>if False:</code>. Predict and Run. Compare the output to Keep local and inspect the host allocation.</li>
  <li>Choose <strong>13 values · keep local</strong> and restore the starter. Select thread 12, then 13 in the model. Predict all outputs and count array operations for the 13 active threads. Run and check the last value.</li>
</ol>`;
export const fusionConsole='<p id="fusion-observed" role="status" hidden></p>';

export function mountFusion({find,lesson,fixture,starter,source,runState}){
  const get=id=>find('fusion-'+id);
  let program,config,kind,thread=0,lines=[];
  const selection=visualSelection(get('threads'),i=>{thread=i;draw();});
  function draw(){
    selection.refresh([thread]);
    const {n,alpha,use_temp}=config.scalars;
    const temporary=kind==='starter'&&use_temp!==0;
    const active=thread<n;
    for(const line of lines){
      const text=line.textContent.trim();
      const used=text==='if i < n:'||active&&(text.startsWith('value = float32')||text.startsWith('if ')||text.startsWith('out[i]')||temporary&&(text.startsWith('temp[i]')||text==='value = temp[i]'));
      line.classList.toggle('current-line',used);
    }
    const {x,y}=config.buffers;
    const value=active?Math.fround(alpha*x.values[thread]+y.values[thread]):null;
    get('path').textContent=active?
      `Thread ${thread}: x[${thread}] = ${x.values[thread]}, y[${thread}] = ${y.values[thread]}. The intermediate is ${value}. ${temporary?'Write it to temp and read it back.':'Keep it in the local value.'} Store max(value, 0) = ${Math.max(0,value)} in out[${thread}].`:
      `Thread ${thread} has i ≥ n, so it skips all array reads and writes.`;
    const rows=[['x and y',2*n,0],['temp',temporary?n:0,temporary?n:0],['out',0,n]];
    get('counts').replaceChildren(...rows.map(row=>{
      const tr=document.createElement('tr');
      row.forEach((cell,i)=>{const td=document.createElement(i===0?'th':'td');if(i===0)td.scope='row';td.textContent=cell;tr.append(td);});return tr;
    }));
    get('total').textContent=`For ${n} active threads, total source requests: ${(temporary?3:2)*n} reads and ${(temporary?2:1)*n} writes.`;
  }
  function update(){
    if(program!==source()||config!==fixture()){
      program=source();config=fixture();kind=fusionVariant(program,starter());
      get('identity').textContent=`${config.label} · ${kind==='bypass'?'Temporary branch bypassed.':kind?'Starter program.':'Trace unavailable for this source. Restore the starter to reopen it.'}`;
      get('model').hidden=!kind;
      find('prediction-prompt').textContent=fusionQuestion(kind,lesson,config);
      if(kind){
        thread=0;
        const code=get('code');code.replaceChildren();
        lines=renderPythonLines(splitProgram(program).kernel.trimEnd(),code);
        get('threads').replaceChildren(...Array.from({length:config.blocks[0]*config.threads[0]},(_,i)=>{
          const b=document.createElement('button');b.type='button';b.dataset.index=i;b.textContent=String(i);b.setAttribute("aria-label",`Thread ${i}`);return b;
        }));
        draw();
      }
    }
    const {busy,failure,result}=runState();
    const current=kind&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===config.id&&result.status==='Ran in GPGPU-Sim.';
    const observed=get('observed');observed.hidden=!current;
    if(current){
      let actual;try{actual=JSON.parse(result.output.replace(/^out = /,''));}catch{actual=null;}
      observed.textContent=Array.isArray(actual)&&actual.length===config.expected.length&&actual.every((v,i)=>v===config.expected[i])?
        'Every printed value matches the reference. The source counts describe the kernel path.':'Compare the printed values with the starter reference.';
    }
  }
  update();return {update};
}
