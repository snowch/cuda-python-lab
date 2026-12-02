import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';
import {visualSelection} from './visual-selection.mjs';
import {precisionQuestion,precisionVariant} from './guided-experiments.mjs';
import {precisionTrace,precisionError,precisionOutput,rounding} from './precision-model.mjs';

const fmt=value=>Number.isSafeInteger(value)?value.toLocaleString('en-US'):String(value);
const power=value=>Number.isSafeInteger(value)?fmt(value):Number.isInteger(Math.log2(value))?'2^'+Math.log2(value):fmt(value);

export const precisionMarkup=`<section class="value-trace precision-trace" aria-labelledby="precision-title">
  <h2 id="precision-title">Follow each rounded addition</h2>
  <div id="precision-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="precision-identity" role="status"></p>
  <div id="precision-model">
    <p>Float32 has a fixed number of bits for significant digits. At powers of two, the gap to the next larger value doubles. Around 2<sup>24</sup> (16,777,216), the gap below is 1 and the gap above is 2.</p>
    <p>At a midpoint, round-to-nearest ties-to-even chooses the representable value whose last stored significand bit is zero. For example, imagine just three significant binary bits: 10 (101 × 2) and 12 (110 × 2) are adjacent, so 11 rounds to 12. Both endpoints are even decimal integers; the stored bits decide. Normal float32 numbers use 24 significant bits, including the leading bit.</p>
    <p>Select a thread. Predict whether <code>(a + b) + c</code> or <code>(a + c) + b</code> keeps 1 for the selected output. The inputs below are the values stored in the float32 arrays.</p>
    <div id="precision-threads" class="precision-threads" role="group" aria-label="Select a thread">
      <button type="button" data-index="0"></button><button type="button" data-index="1"></button>
    </div>
    <p id="precision-question"></p>
    <details id="precision-reveal">
      <summary>Reveal the rounding steps</summary>
      <div class="worked-example">
        <pre class="worked-source" id="precision-code-panel" tabindex="0" aria-label="Worked precision kernel"><code id="precision-code"></code></pre>
        ${workedToolbar('precision','Previous rounding step','Next rounding step')}
        <div class="worked-body">
          <p><strong>What happens?</strong> <span id="precision-what"></span></p>
          <p><strong>Why?</strong> <span id="precision-why"></span></p>
          <h3>Modeled float32 number line</h3>
          <p class="editor-note">Upper diamond: exact sum. Lower circle: rounded result. The positions follow the distances between adjacent representable values.</p>
          <p id="precision-exact"></p>
          <div class="precision-line" aria-hidden="true"><i></i><b id="precision-exact-marker"></b><b id="precision-result-marker"></b></div>
          <div class="precision-labels"><span id="precision-lower"></span><span id="precision-upper"></span></div>
          <p id="precision-distances"></p>
          <p id="precision-chosen" role="status"></p>
          <p id="precision-steps"></p>
          <p id="precision-reference"></p>
        </div>
      </div>
    </details>
    <details>
      <summary>Explore the spacing just below the boundary (model only)</summary>
      <p id="precision-boundary"></p>
      <p>Between consecutive powers of two, each step uses the same number of bits for the significant digits. Doubling the scale doubles the distance between adjacent representable values.</p>
    </details>
  </div>
</section>`;

export const precisionPractical=`<ol id="precision-experiment">
  <li>Choose <strong>Near the precision limit</strong>. Predict both outputs, Run and compare each with the exact sum 1.</li>
  <li>Change <code>a[i] + b[i]</code> to <code>a[i] + c[i]</code> and <code>first + c[i]</code> to <code>first + b[i]</code>. Predict and rerun. Compare the rounding steps and absolute errors.</li>
  <li>Choose <strong>Smaller integers</strong>, then use <strong>Editor tools → Restore starter</strong>. Predict and Run the original grouping.</li>
  <li>Return to Near the precision limit and restore the starter. In <code>main()</code>, set <code>a_host[0] = np.float32(16777218)</code> and <code>c_host[0] = -a_host[0]</code> immediately before their respective transfers (after each array has been created). Predict both rounded results and compare with the exact sum 1. Use the current code for this new input.</li>
</ol>`;
export const precisionConsole=`<div id="precision-observed" hidden role="status">
  <p id="precision-expected"></p>
  <p id="precision-starter-match"></p>
  <p id="precision-errors"></p>
  <p class="editor-note">Absolute error is the distance from the exact reference. Relative error divides that distance by the magnitude of the reference. Relative error is undefined when the reference is zero.</p>
</div>`;

export function mountPrecision({find,lesson,fixture,starter,source,runState}){
  const get=id=>find('precision-'+id);
  const show=(id,text)=>{const el=get(id);if(el.textContent!==text)el.textContent=text;};
  const reveal=get('reveal'),panel=get('code-panel');
  let kind,program,config,rows,thread=0,stage=0,lines=[];
  const select=visualSelection(get('threads'),index=>{thread=index;draw();});
  const steps=mountSteps(reveal,[],index=>{stage=index;draw();});
  const below=rounding(2**24-1);
  show('boundary',`At ${fmt(below.exact)}, adding 1 gives ${fmt(below.exact+1)} exactly. The gap immediately below the boundary is 1. Adding one more gives ${fmt(2**24+1)}, halfway between ${fmt(2**24)} and ${fmt(2**24+2)}.`);

  function draw(){
    select.refresh([thread]);
    const trace=rows[thread],round=stage===0?trace.first:trace.second;
    const [a,b,c]=trace.inputs,firstOperand=kind==='starter'?b:c,secondOperand=kind==='starter'?c:b;
    const expression=stage===0?`${fmt(a)} + (${fmt(firstOperand)})`:`${fmt(trace.first.rounded)} + (${fmt(secondOperand)})`;
    lines.forEach(line=>line.classList.toggle('current-line',line.textContent.trim().startsWith(stage===0?'first =':'out[i] =')));
    show('question',`Thread ${thread}: which grouping will keep 1 for out[${thread}]?`);
    show('what',`The exact sum of ${expression} is ${fmt(round.exact)}. Float32 stores ${fmt(round.rounded)}.`);
    show('why',round.representable?'The exact sum is representable in float32.':round.tie?
      'Both adjacent floats are equally far away. Round-to-nearest ties-to-even chooses the one whose least significant stored significand bit is 0.':
      'The exact sum is closer to the selected representable float32 value.');
    show('exact',`Exact sum: ${fmt(round.exact)}.`);
    const endpoint=(side,value,distance)=>round.representable?`${fmt(round.exact)} ${side} ${power(distance)}`:fmt(value);
    show('lower',endpoint('−',round.lower,round.down));show('upper',endpoint('+',round.upper,round.up));
    const pos=value=>100*(value-round.lower)/(round.upper-round.lower)+'%';
    get('exact-marker').style.left=pos(round.exact);
    get('result-marker').style.left=pos(round.rounded);
    show('distances',`Distance to lower value: ${power(round.down)}. Distance to upper value: ${power(round.up)}.`);
    show('chosen',`Rounded value: ${fmt(round.rounded)}.`);
    show('steps',`First addition stores ${fmt(trace.first.rounded)} in first. ${stage===0?'The second addition uses that stored value.':`Second addition stores ${fmt(trace.second.rounded)} in out[${thread}].`}`);
    show('reference',`Exact sum of all three original inputs: ${fmt(trace.reference)}.`);
  }

  function update(){
    const nextConfig=fixture(),sourceText=source();
    if(program!==sourceText||config!==nextConfig){
      if(config!==nextConfig)thread=0;
      config=nextConfig;program=sourceText;kind=precisionVariant(program,starter());
      get('model').hidden=!kind;
      show('identity',`${config.label} · ${kind==='regrouped'?'Regrouped program.':kind?'Starter program.':'Trace unavailable for this source. Choose Editor tools → Restore starter to reopen it.'}`);
      find('prediction-prompt').textContent=precisionQuestion(kind,lesson,config);
      if(kind){
        rows=config.buffers.a.values.map((a,i)=>precisionTrace(a,config.buffers.b.values[i],config.buffers.c.values[i],kind));
        [...get('threads').children].forEach((button,i)=>{
          const [a,b,c]=rows[i].inputs;
          button.textContent=`Thread ${i} · a = ${fmt(a)}, b = ${fmt(b)}, c = ${fmt(c)}`;
        });
        const code=get('code');code.replaceChildren();panel.scrollTop=0;
        lines=renderPythonLines(splitProgram(program).kernel.trimEnd(),code);
        steps.setSteps(['Round the first addition','Round the second addition']);
      }
    }
    const {busy,failure,result}=runState();
    const current=kind&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===config.id&&result.status==='Ran in GPGPU-Sim.';
    const actual=current&&precisionOutput(result.output,rows.length);
    get('observed').hidden=!actual;
    if(actual){
      const matching=actual.every((v,i)=>v===rows[i].output);
      show('expected',matching?'The printed values match the float32 reference for the open grouping.':'The printed values differ from the float32 reference for the open grouping.');
      show('starter-match',`Matches starter arithmetic: ${actual.every((v,i)=>v===config.expected[i])?'Yes':'No'}.`);
      const errors=actual.map((value,i)=>{
        const {absolute,relative}=precisionError(value,rows[i].reference);
        return `out[${i}]: absolute ${fmt(absolute)}, relative ${relative===null?'undefined':fmt(relative)}`;
      });
      show('errors',`Error relative to exact sum: ${errors.join('. ')}.`);
    }
  }
  update();
  return {update};
}
