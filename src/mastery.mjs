import {isDistributed} from './mastery-distributed.mjs';
import {isJetson} from './mastery-jetson.mjs';
import {isInference} from './mastery-inference.mjs';
import {isAdvanced} from './mastery-advanced.mjs';
import {aiContent,isAI,isAICalculated,aiArrays,aiMatrix,admitAI,compareAI,mountAIModel} from './mastery-ai.mjs';
import {visualSelection} from './visual-selection.mjs';
import {isPerformance,performanceContent,admitPerformance,mountPerformanceModel} from './mastery-performance.mjs';
import {isArchitecture,architectureContent,admitArchitecture,mountArchitectureModel} from './mastery-architecture.mjs';
import {isCooperative,admitCooperative,cooperativeArrays,shapeKey,dtypeKey,cooperativeContent,mountCooperativeModel} from './mastery-cooperative.mjs';
import {isExtension,admitExtension,extensionFeedback,extensionContent,mountExtensionModel,budgetMarkup,mountBudget} from './mastery-extension.mjs';

const practiceContent={...extensionContent,...cooperativeContent,...architectureContent,...performanceContent,...aiContent};
const calculated=slug=>isArchitecture(slug)||isPerformance(slug)||isAI(slug);
const taskFirst=slug=>isCooperative(slug)||calculated(slug);
const hasCustomContent=slug=>isExtension(slug)||taskFirst(slug);
const rectangular=slug=>slug==='mastery-rectangular';
const adversarial=slug=>slug==='mastery-adversarial';
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const name='([a-zA-Z][a-zA-Z0-9_]*)';
const reserved=new Set(['cuda','np','values','out','rows','cols','n','visits','range']);
const validNames=(...names)=>new Set(names).size===names.length&&names.every(n=>!reserved.has(n));
const invalid=error=>({error});
function parts(source){
  const start=source.indexOf('\n@cuda.jit\n'),host=source.indexOf('\ndef main():');
  if(start<0||host<=start)return null;
  return {header:source.slice(0,start).trimEnd(),kernels:source.slice(start,host).trim(),
    host:source.slice(host).trim()};
}
function inputOf(header){
  try{return JSON.parse(header.match(/^INPUT = (.*)$/m)?.[1]??'');}catch{return null;}
}
function safeInput(input,matrix){
  const integer=v=>Number.isInteger(v)&&Math.abs(v)<=100;
  if(!Array.isArray(input)||input.length<1||input.length>16)return false;
  if(!matrix)return input.every(integer);
  const cols=input[0]?.length;
  return Number.isInteger(cols)&&cols>=1&&cols<=16&&input.every(row=>Array.isArray(row)&&row.length===cols&&row.every(integer));
}
function expressionSafe(expression,indices,otherNames=[]){
  if(expression.length>100||/[$~]|\*\*|\d{4}/.test(expression))return false;
  const access=new RegExp('values\\[\\s*'+indices.join('\\s*,\\s*')+'\\s*\\]','g');
  let reduced=expression.replace(access,'$');
  for(const i of [...indices,...otherNames])reduced=reduced.replace(new RegExp('\\b'+i+'\\b','g'),'~');
  return /^[\d$~+*() \-]+$/.test(reduced);
}
function bodyLines(body){
  return body.split('\n').filter(line=>line.trim()&&!line.trimStart().startsWith('#')).map(line=>line.trimEnd());
}
function valueKernel(body,matrix){
  const lines=bodyLines(body);
  if(equal(lines,['    pass']))return {blank:true};
  if(lines.length!==3)return null;
  const mapping=lines[0].match(matrix?new RegExp('^    '+name+', *'+name+' = cuda\\.grid\\(2\\)$'):new RegExp('^    '+name+' = cuda\\.grid\\(1\\)$'));
  if(!mapping)return null;
  const x=mapping[1],y=mapping[2];
  if(!validNames(...mapping.slice(1)))return null;
  const guard=matrix?[`    if ${y} < rows and ${x} < cols:`,`    if ${x} < cols and ${y} < rows:`]:[`    if ${x} < n:`];
  if(!guard.includes(lines[1]))return null;
  const indices=matrix?[y,x]:[x];
  const assignment=lines[2].match(new RegExp('^        out\\[\\s*'+indices.join('\\s*,\\s*')+'\\s*\\] = (.+)$'));
  if(lines[2]==='        pass')return {blank:true};
  return assignment&&expressionSafe(assignment[1],indices)?{blank:false}:null;
}
function visitKernel(body){
  const lines=bodyLines(body);
  if(equal(lines,['    pass']))return {blank:true};
  if(lines.length===4){
    const first=lines[0].match(new RegExp('^    '+name+' = cuda\\.grid\\(1\\)$'))?.[1];
    const stride=lines[1].match(new RegExp('^    '+name+' = cuda\\.(?:gridDim\\.x \\* cuda\\.)?blockDim\\.x$'))?.[1];
    const index=lines[2].match(new RegExp('^    for '+name+' in range\\('+first+', n, '+stride+'\\):$'))?.[1];
    if(!first||!stride||!index||!validNames(first,stride,index))return null;
    if(lines[3]==='        pass')return {blank:true};
    return lines[3]===`        cuda.atomic.add(visits, ${index}, 1)`?{blank:false}:null;
  }
  if(lines.length===3){
    const i=lines[0].match(new RegExp('^    '+name+' = cuda\\.grid\\(1\\)$'))?.[1];
    if(i&&validNames(i)&&lines[1]===`    if ${i} < n:`&&lines[2]===`        cuda.atomic.add(visits, ${i}, 1)`)return {blank:false};
  }
  return null;
}
function kernelsOf(source,matrix){
  const chunks=source.split('\n@cuda.jit\n');
  if(matrix){
    const prefix='@cuda.jit\ndef kernel(values, out, rows, cols):\n';
    return chunks.length===1&&source.startsWith(prefix)?valueKernel(source.slice(prefix.length),true):null;
  }
  const a='@cuda.jit\ndef double(values, out, n):\n',b='def count_visits(visits, n):\n';
  if(chunks.length!==2||!chunks[0].startsWith(a)||!chunks[1].startsWith(b))return null;
  const values=valueKernel(chunks[0].slice(a.length),false),visits=visitKernel(chunks[1].slice(b.length));
  return values&&visits?{blank:values.blank||visits.blank}:null;
}
function reference(input,matrix){
  const out=matrix?input.map((row,r)=>row.map((v,c)=>v+10*r+c)):input.map(v=>2*v);
  const result={out,shape:matrix?[input.length,input[0].length]:[input.length],dtype:'int32'};
  if(!matrix)Object.assign(result,{visits:input.map(()=>1),visits_shape:[input.length],visits_dtype:'int32'});
  return result;
}
// Bounded exercise admission: fixed imports/host and signatures, explicit guarded
// value writes plus atomic visit patterns. This is not a Python sandbox or a
// certificate for arbitrary CUDA programs.
export function admitMastery(slug,fixture,source){
  if(isJetson(slug)||isDistributed(slug))return {error:"This chapter is calculated-only; browser execution is not supported."};
  if(isAI(slug))return admitAI(slug,fixture,source);
  const matrix=rectangular(slug),current=parts(source),original=parts(fixture.program);
  if(isPerformance(slug))return admitPerformance(slug,fixture,source);
  if(isArchitecture(slug))return admitArchitecture(slug,fixture,source);
  if(isCooperative(slug))return admitCooperative(slug,fixture,source,current,original,bodyLines);
  if(isExtension(slug))return admitExtension(slug,fixture,source,current,original,{bodyLines,expressionSafe});
  if(!current||!original)return invalid('Keep the supplied imports, signatures and host program; restore the case if needed.');
  const input=inputOf(current.header);
  if(!safeInput(input,matrix))return invalid('Use a nonempty rectangular or 1D input with at most 16 entries per axis and integers from −100 to 100.');
  if(fixture.challenge&&!equal(input,fixture.input))return invalid('Keep the supplied independent challenge input so its reference stays fixed.');
  const header=current.header.replace(/^INPUT = .*$/m,'INPUT = '+JSON.stringify(fixture.input));
  if(header!==original.header)return invalid('Only the INPUT line and the bounded kernel/launch edits are supported.');
  const guided=fixture.guided&&parts(fixture.guided);
  if(current.host!==original.host&&current.host!==guided?.host)return invalid('Keep the supplied host or use the exact named guided edit.');
  const short=current.host!==original.host;
  if(matrix&&short&&input[0].length<2)return invalid('Floor division would launch zero blocks; use at least two columns.');
  const kernels=kernelsOf(current.kernels,matrix);
  if(!kernels)return invalid('Use the supplied kernel signatures and the bounded guarded index patterns described above. Keep each array read and write inside its bounds guard; the diagnostic uses atomic increments.');
  const width=matrix?input[0].length:input.length,height=matrix?input.length:1;
  const x=short?(matrix?Math.floor(width/2):1):Math.ceil(width/2);
  const grid=[x,matrix?Math.ceil(height/2):1,1],block=[2,matrix?2:1,1];
  return {input,oracle:equal(input,fixture.input)?fixture.oracle:reference(input,matrix),blank:kernels.blank,
    known:!fixture.challenge&&(source===fixture.program||source===fixture.guided),
    launches:matrix?[{kernel:'kernel',grid,block}]:[{kernel:'double',grid,block},{kernel:'count_visits',grid:[2,1,1],block:[2,1,1]}],
    coverage:x*2>=width};
}
function consoleFields(output){
  const fields={};
  for(const line of output.trim().split('\n')){
    const match=line.match(/^(out|shape|dtype|visits|visits_shape|visits_dtype|logical_shape|(?:partials|local|totals|prefix|out|counts|starts)(?:_shape|_dtype)?) = (.*)$/);
    if(!match||Object.hasOwn(fields,match[1]))return null;
    try{fields[match[1]]=match[1].endsWith('dtype')?match[2]:JSON.parse(match[2]);}
    catch{return null;}
  }
  return fields;
}
function firstDifference(name,actual,expected){
  if(!Array.isArray(actual)||actual.length!==expected.length)return `${name}: expected array length ${expected.length}; received ${Array.isArray(actual)?actual.length:'no array'}.`;
  for(let i=0;i<expected.length;i++){
    if(Array.isArray(expected[i])){
      if(!Array.isArray(actual[i])||actual[i].length!==expected[i].length)return `${name} row ${i}: expected length ${expected[i].length}.`;
      for(let j=0;j<expected[i].length;j++)if(actual[i][j]!==expected[i][j])return `${name}[${i}, ${j}]: expected ${expected[i][j]}, actual ${actual[i][j]}.`;
    }else if(actual[i]!==expected[i])return `${name}[${i}]: expected ${expected[i]}, actual ${actual[i]}.`;
  }
  return '';
}
function compareArray(fields,oracle,name,shapeKey,dtypeKey){
  if(!equal(fields[shapeKey],oracle[shapeKey]))return `${name} shape: expected ${JSON.stringify(oracle[shapeKey])}, actual ${JSON.stringify(fields[shapeKey])}.`;
  if(fields[dtypeKey]!==oracle[dtypeKey])return `${name} dtype: expected ${oracle[dtypeKey]}, actual ${fields[dtypeKey]??'missing'}.`;
  return firstDifference(name,fields[name],oracle[name]);
}
export function evaluateMastery(slug,fixture,source,result){
  const admitted=admitMastery(slug,fixture,source);
  if(admitted.error||result?.source!==source||result?.caseId!==fixture.id||result?.status!=='Ran in GPGPU-Sim.'||result.error||!result.runId)return null;
  const launches=result.launchReport?.launches;
  const launchMatch=result.launchReport?.runId===result.runId&&Array.isArray(launches)&&launches.length===admitted.launches.length&&
    launches.every((l,i)=>l.ordinal===i+1&&l.kernel===admitted.launches[i].kernel&&equal(l.grid,admitted.launches[i].grid)&&equal(l.block,admitted.launches[i].block));
  const fields=consoleFields(result.output);
  const aiReportOK=!isAI(slug)||(result.launchReport?.version===1&&Array.isArray(launches)&&launches.every(l=>Array.isArray(l.grid)&&Array.isArray(l.block)&&l.totalThreads===l.grid.reduce((a,b)=>a*b,1)*l.block.reduce((a,b)=>a*b,1)));
  if(!fields||!launchMatch||!aiReportOK||(calculated(slug)&&!isAI(slug)&&!equal(Object.keys(fields).sort(),['dtype','out','shape'])))return {passed:false,message:'Missing or mismatched observed launch or Console fields; no assessment.',fields:null};
  const valueError=isAI(slug)?compareAI(fields,admitted.oracle,slug):compareArray(fields,admitted.oracle,'out',shapeKey(slug,'out'),dtypeKey(slug,'out'));
  const intermediates=isCooperative(slug)?cooperativeArrays(slug).filter(name=>name!=='out').map(name=>({name,error:compareArray(fields,admitted.oracle,name,shapeKey(slug,name),dtypeKey(slug,name))})):[];
  const intermediatePass=intermediates.every(x=>!x.error);
  const matchedIntermediates=intermediates.filter(x=>!x.error).map(x=>x.name);
  const visitError=adversarial(slug)?compareArray(fields,admitted.oracle,'visits','visits_shape','visits_dtype'):'';
  const extra=isExtension(slug)?extensionFeedback(slug,fixture,admitted,fields,valueError):{valid:true,messages:[]};
  const passed=!valueError&&!visitError&&extra.valid&&intermediatePass&&!admitted.skip&&admitted.coverage&&!admitted.blank;
  const lines=[valueError||'All output values, shape and dtype match the CPU reference.',
    adversarial(slug)&&(visitError||'Separate diagnostic visit counts, shape and dtype match the CPU reference.'),
    admitted.coverage?'Observed launch dimensions cover the prescribed input domain; this alone does not establish writes.':'Observed output launch leaves input positions without owners.',
    ...intermediates.filter(x=>x.error).map(x=>x.error),
    ...(matchedIntermediates.length?[`Intermediate arrays ${matchedIntermediates.join(", ")}: values, shapes and dtypes match the CPU reference.`]:[]),
    ...(isCooperative(slug)&&admitted.skip?[admitted.skip]:[]),
    ...extra.messages,
    admitted.blank?'At least one kernel is still blank.':null,
    fixture.challenge?(passed?'Independent case passed for this exact submission.':'Independent case needs another attempt.'):(passed?'Reference case matches for this run.':'Inspect the difference before restoring or correcting the program.')];
  return {passed,message:lines.filter(Boolean).join(' '),fields,oracle:admitted.oracle,launches};
}

const prereqs=slug=>hasCustomContent(slug)?practiceContent[slug].prereqs.map(([route,label])=>`<a href="#lesson/${route}">${label}</a>`).join(' · '):rectangular(slug)?
  '<a href="#lesson/vector-add">One thread, one element</a> · <a href="#lesson/grid-stride">Grid stride</a> · <a href="#lesson/coalescing">Coalescing</a>':
  '<a href="#lesson/vector-add">Vector addition</a> · <a href="#lesson/grid-stride">Grid stride</a> · <a href="#lesson/histogram">Histogram</a>';
export const masteryMarkup=slug=>`<section class="value-trace" aria-labelledby="mastery-title">
  <h2 id="mastery-title">${practiceContent[slug]?.heading??(rectangular(slug)?'Map a thread to an output cell':'Compare output values and visits')}</h2>
  <p>Prerequisites: ${prereqs(slug)}. <a href="#course">Course outline</a>.</p>
  ${taskFirst(slug)?'':`<div id="${slug}-choice"></div><p id="case-note" class="editor-note">Each case keeps its own complete program and prediction.</p>`}
  <p id="mastery-identity"></p>
  <div id="mastery-model" hidden>
    ${practiceContent[slug]?.model??(rectangular(slug)?'<p id="mastery-launch-model"></p><p>Choose a global thread coordinate (x, y). The row is y and the column is x. The model describes the selected source and its logical launch.</p><div id="mastery-coordinates" role="group" aria-label="Select a global thread coordinate"></div><p id="mastery-coordinate" role="status"></p>':'<p>Follow the two launches in the source. The first writes values; the second independently increments visit counters. The diagnostic cannot establish the first kernel’s actual visits.</p>')}
  </div>
  ${taskFirst(slug)?'':`<div id="mastery-challenge" hidden>
    <h3>Independent submission</h3>
    <p>${practiceContent[slug]?.challenge??(rectangular(slug)?'Implement out[row, col] = values[row, col] + 10 × row + col. Use cuda.grid(2) to choose column and row.':'Implement a guarded doubling kernel and a separate atomic visit-count kernel. Each valid output has one writer. Count each index once using a grid-stride loop.')}</p>
    <p>Keep the supplied signatures and input; make only the permitted launch edits for this case. The starter has blank kernel bodies. Use the allowed patterns below. The reproducible case is visible in this client-side exercise; its checks are not hidden or tamper-proof.</p>
  </div>`}
  ${taskFirst(slug)?'':`<details id="mastery-supported" open><summary>Supported practice code and input limits</summary>
    <p>${practiceContent[slug]?.domain??'Use nonempty arrays, at most 16 entries on each axis, with integer values between −100 and 100. You may change the INPUT literal in worked and guided cases. Independent inputs are fixed. Keep the supplied Python imports, signatures and host apart from the exact guided launch/initialization edits.'}</p>
    <p>${practiceContent[slug]?.pattern??(rectangular(slug)?'Use two distinct variable names for cuda.grid(2), followed by one if testing both upper bounds with and. Inside that guard write the output cell indexed in row, column order. The right side may use the matching input cell, coordinate variables and integer arithmetic (use +, - and *; no powers).':'Use cuda.grid(1) with a named index, one if testing the upper bound, and one indexed output assignment inside that guard. The diagnostic accepts either a bounded range loop using grid or block width as stride, or a direct guarded atomic increment. The right side of the output assignment may use matching input, index and integer arithmetic (+, - and *; no powers).')}</p>
    <p>Use ordinary four-space indentation, with another four spaces inside the guard or loop. Blank bodies may use pass. These narrow exercise checks prevent the prescribed unsafe input/launch patterns; they are not a general CUDA safety verifier.</p>
  </details>`}
</section>`;
const cooperativeChallenge=slug=>`<div id="mastery-challenge" hidden>
    <h3>Independent submission</h3>
    <p>${practiceContent[slug].challenge}</p>
    <p>Start from blank kernel bodies. Follow the visible constraints; exact code recipes are optional. These client-side checks are reproducible, not hidden or tamper-proof.</p>
  </div>`;
export const masteryReference=slug=>taskFirst(slug)?`<section class="reading mastery-reference" aria-label="Optional practice reference">
  <details id="mastery-supported"><summary>Exact code recipes (optional help)</summary>
    <div id="mastery-recipe-body"><p>Try the independent kernels before opening these recipes. They describe the precise bounded code forms the checker accepts, including complete solutions.</p>
      ${practiceContent[slug].patterns.map(p=>`<p>${p}</p>`).join("")}</div>
  </details>
</section>`:'';
export const masteryPractical=slug=>`${taskFirst(slug)?'<p>Try worked → guided → independent. Compare the full result with the CPU reference below Console. An independent attempt unlocks a hint and teach-back; reading completion is separate from passing the case.</p>':`<ol class="mastery-instructions">
  <li>Run the worked case. Predict first, then compare the full output to the CPU reference below the Console.</li>
  <li>${practiceContent[slug]?.guided??(rectangular(slug)?'Choose Guided · floor division. Make the named launch edit and predict the missing column. The remaining sentinel values show the uncovered cells.':'Choose each guided case in turn: under-launch with zeros, under-launch with a sentinel, then repeated atomic visits. Try a different signed INPUT in the masked case to expose a missing write without the sentinel.')}</li>
  <li>Choose an Independent case. Start with blank kernels, make your own submission and run it. After an attempt, a hint and teach-back question become available. Reading completion is separate from passing a case.</li>
</ol>`}
  ${taskFirst(slug)?`<p id="case-note" class="editor-note">Each case keeps its own complete program and prediction.</p>${cooperativeChallenge(slug)}
    <div id="mastery-constraints"><h3>Required practice constraints</h3>
      <p>${practiceContent[slug].domain}</p>
      <p>${practiceContent[slug].constraints} ${(isAdvanced(slug)||isInference(slug))?'Use the exact variable names and four-space indentation in the recipe.':'Use consistent local names and four-space indentation.'} Blank bodies may use pass. These narrow checks bound this exercise; they are not a general CUDA safety verifier.</p>
      <button type="button" id="mastery-open-recipes" class="trace-link" aria-controls="mastery-supported">Open exact code recipes (optional)</button>
    </div>`:''}`;
export const masteryConsole=slug=>`<section id="mastery-feedback" aria-labelledby="mastery-feedback-title">
  <h3 id="mastery-feedback-title">Practice feedback</h3>
  <p id="mastery-verdict" role="status">Run the current program to compare its result.</p>
  <button type="button" id="mastery-review-patterns" class="button" hidden>Review supported practice patterns</button>
  <div id="mastery-observed" hidden><h4>Observed launches · GPGPU-Sim</h4><ol id="mastery-launches"></ol></div>
  <div id="mastery-result-table" class="table-scroll ${isCooperative(slug)?'cooperative-results':''}" tabindex="0" role="region" aria-label="Expected and observed practice results" hidden><table><thead><tr><th scope="col">Index</th><th scope="col">Expected value</th><th scope="col">Actual value</th><th scope="col" id="mastery-expected-visits">Expected visits</th><th scope="col" id="mastery-actual-visits">Actual visits</th></tr></thead><tbody id="mastery-result-rows"></tbody></table></div>
  <details id="mastery-hint" hidden><summary>Hint and teach-back</summary><p>${practiceContent[slug]?.hint??(rectangular(slug)?'Use cuda.grid(2) to obtain two coordinates. Guard both axes before reading or writing. Explain why floor division can leave a column untouched even when the guard is correct.':'Guard each global index before the output write. Use the total launched thread count as the diagnostic stride. Explain why a matching output with zeros can hide missing writes, and why the separate diagnostic cannot prove race freedom.')}</p></details>
  ${slug==='mastery-block-choice'?budgetMarkup:''}
</section>`;
export function mountMastery({find,slug,fixture,source,runState}){
  const matrix=rectangular(slug);
  let lastSource,lastFixture,admitted;
  const coords=matrix?find('mastery-coordinates'):null;
  const extension=isCooperative(slug)?mountCooperativeModel({slug,find}):isExtension(slug)?mountExtensionModel({slug,find}):null;
  if(slug==='mastery-block-choice')mountBudget(find);
  if(isArchitecture(slug))mountArchitectureModel(slug,find('architecture-model'));
  if(isPerformance(slug))mountPerformanceModel(slug,find('architecture-model'));
  const syncAI=isAI(slug)?mountAIModel(slug,find('architecture-model')):null;
  const openRecipes=()=>{const d=find('mastery-supported');d.open=true;d.querySelector('summary').focus({preventScroll:true});d.scrollIntoView({block:taskFirst(slug)?'start':'center'});};
  find('mastery-review-patterns').onclick=openRecipes;
  if(taskFirst(slug))find('mastery-open-recipes').onclick=openRecipes;
  const selection=coords&&visualSelection(coords,i=>drawCoordinate(i));
  function drawCoordinate(i){
    const [gx,gy]=admitted.launches[0].grid,[bx,by]=admitted.launches[0].block;
    const width=gx*bx,x=i%width,y=Math.floor(i/width);
    selection.refresh([i]);
    const valid=y<admitted.input.length&&x<admitted.input[0].length;
    find('mastery-coordinate').textContent=valid?
      `Global (x=${x}, y=${y}) owns cell [row ${y}, column ${x}]. Model input ${admitted.input[y][x]}, reference output ${admitted.oracle.out[y][x]}.`:
      `Global (x=${x}, y=${y}) is outside an axis. The bounds guard skips the cell.`;
  }
  function update(){
    const f=fixture(),py=source();
    if(lastSource!==py||lastFixture!==f){
      if(taskFirst(slug)&&lastFixture!==f)find('mastery-supported').open=false;
      const changedCase=lastFixture!==f; const oldModelCase=admitted?.modelCase;
      lastSource=py;lastFixture=f;admitted=admitMastery(slug,f,py);
      if(syncAI&&(changedCase||oldModelCase!==admitted.modelCase))syncAI({...f,id:admitted.modelCase??f.id});
      find('mastery-identity').textContent=f.label+' · '+(calculated(slug)?'Calculated model is independent of the submitted source.':admitted.error?'Unsupported edit; review the supported patterns.':admitted.known?'Authored source model.':'Current custom source; model unavailable.');
      find('mastery-model').hidden=isAI(slug)?f.challenge:!calculated(slug)&&!admitted.known;
      find('mastery-challenge').hidden=!f.challenge;
      find('prediction-prompt').textContent=f.challenge?'Predict the result of your own submission before Run.':practiceContent[slug]?.question??(matrix?'Which row/column cells should be written, and which remain untouched?':'Which output values and diagnostic counts do you expect?');
      if(extension&&admitted.known)extension(admitted,f);
      if(coords&&admitted.known){
        const [gx,gy]=admitted.launches[0].grid;
        const width=gx*2,height=gy*2;
        find('mastery-launch-model').textContent=`Conceptual launch: grid (${gx}, ${gy}), blocks of (2, 2), giving ${width} × ${height} logical threads. ${width<admitted.input[0].length?'No thread is launched for final column '+width+'.':'The ceiling covers every row and column.'}`;
        coords.style.gridTemplateColumns=`repeat(${width}, minmax(0, 1fr))`;
        coords.replaceChildren(...Array.from({length:width*height},(_,i)=>{
          const x=i%width,y=Math.floor(i/width),b=document.createElement('button');
          b.type='button';b.dataset.index=i;b.textContent=`${x},${y}`;b.setAttribute('aria-label',`Global column ${x}, row ${y}`);return b;
        }));
        drawCoordinate(0);
      }
    }
    const state=runState(),result=state.result;
    const current=result?.source===py&&result.caseId===f.id;
    const assessment=!state.busy&&!state.failure&&!state.cancelled&&evaluateMastery(slug,f,py,result);
    find('mastery-verdict').textContent=assessment?assessment.message:
      state.validationFailure?'The supported-practice check stopped this run. '+state.validationFailure:
      current&&result.error?'The program stopped with an error. Review Console, then try again.':'Run the current program to compare its result.';
    find('mastery-review-patterns').hidden=!state.validationFailure;
    find('mastery-hint').hidden=!f.challenge||!(current||state.validationFailure);
    const table=find('mastery-result-table'),rows=find('mastery-result-rows');
    table.hidden=!assessment?.fields;
    const observed=find('mastery-observed'),observedList=find('mastery-launches');
    observed.hidden=!assessment?.launches;
    observedList.replaceChildren(...(assessment?.launches??[]).map(launch=>{
      const item=document.createElement('li');
      item.textContent=`${launch.kernel}: grid (${launch.grid.join(', ')}), block (${launch.block.join(', ')}).`;
      return item;
    }));
    const hasVisits=adversarial(slug);
    find('mastery-expected-visits').hidden=!hasVisits;find('mastery-actual-visits').hidden=!hasVisits;
    rows.replaceChildren();
    if(assessment?.fields){
      const {fields,oracle}=assessment;
      const add=(label,expected,observed,visitsExpected,visitsObserved)=>{
        const row=document.createElement('tr');
        for(const [i,item] of [label,expected,observed,...(hasVisits?[visitsExpected,visitsObserved]:[])].entries()){
          const cell=document.createElement(i===0?'th':'td');if(i===0)cell.scope='row';cell.textContent=item===undefined?'—':String(item);row.append(cell);
        }
        rows.append(row);
      };
      if(aiMatrix(slug))oracle.out.forEach((row,r)=>row.forEach((v,c)=>add(`${r}, ${c}`,v,fields.out?.[r]?.[c])));
      else if(isAI(slug))for(const name of aiArrays(slug))oracle[name].forEach((v,i)=>add(name+'['+i+']',v,fields[name]?.[i]));
      else if(matrix)oracle.out.forEach((row,r)=>row.forEach((v,c)=>add(`${r}, ${c}`,v,fields.out?.[r]?.[c])));
      else if(isCooperative(slug))for(const name of cooperativeArrays(slug))oracle[name].forEach((value,i)=>add(name+'['+i+']',value,fields[name]?.[i]));
      else oracle.out.forEach((v,i)=>add(practiceContent[slug]?.label(i,f)??i,v,fields.out?.[i],oracle.visits?.[i],fields.visits?.[i]));
    }
  }
  update();return {update};
}
export function masteryNotebook({lesson,source,fixture,runtime}){
  const markdown=text=>({cell_type:'markdown',metadata:{},source:text});
  const code=text=>({cell_type:'code',metadata:{},source:text,execution_count:null,outputs:[]});
  return {nbformat:4,nbformat_minor:2,metadata:{kernelspec:{display_name:'Python 3',language:'python',name:'python3'},language_info:{name:'python'},accelerator:'GPU',
    cuda_lab:{case:fixture.id,practice:fixture.challenge?'independent':'worked-guided'}},
    cells:[markdown(`# ${lesson.title}\n\nCurrent exported case: ${fixture.label}. Predict from the exact Python below. Browser assessment is based on the current executed program, and this optional native notebook does not certify it. Use the pinned Numba-CUDA-MLIR 0.6.0 / CUDA 12 environment described in the course GPU appendix. Review the read-only preflight first.`),
      code(runtime.trimEnd()+'\n\nNATIVE_READY = lab_preflight()\nif not NATIVE_READY:\n    raise RuntimeError("Review the GPU environment before running the program.")'),
      markdown('Run the current exported program only after confirming the compatible environment and reviewing its bounds guards. The independent case preserves the open editor, including any blank bodies.'),
      code(source)]};
}
