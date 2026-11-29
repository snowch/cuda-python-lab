import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {caseQuestion} from './guided-experiments.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';
import {visualSelection} from './visual-selection.mjs';
import {dotProduct,matmulBlock} from './matmul-model.mjs';

const grid=(name,label)=>`<div id="mat-${name}" class="mat-grid" role="group" aria-label="${label}"></div>`;
const table=(name,label,columns)=>`<table class="mat-table" aria-label="${label}"><thead><tr>${columns.map(title=>`<th scope="col">${title}</th>`).join('')}</tr></thead><tbody id="mat-${name}"></tbody></table>`;

export const matmulMarkup=`<section class="value-trace matmul-trace" aria-labelledby="mat-title">
  <h2 id="mat-title">Build one output from a dot product</h2>
  <div id="matmul-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="mat-identity" role="status"></p>
  <div id="mat-model">
    <p id="mat-shape"></p>
    <p>Select an output cell by its row and column. Use the arrow keys to move between cells.</p>
    ${grid('outputs','Output row and column')}
    <p id="mat-question"></p>
    <div class="mat-inputs" aria-hidden="true">
      <section><h3>Input A</h3><div class="mat-grid" id="mat-a-input"></div></section>
      <section><h3>Input B</h3><div class="mat-grid" id="mat-b-input"></div></section>
    </div>
    <p class="mat-sr" id="mat-operands" aria-live="polite"></p>
    <details id="mat-reveal">
      <summary>Reveal the dot product and trace the tiles</summary>
      <p id="mat-dot"></p>
      ${table('dot-terms','Dot product',['Inner index','A','B','Product','Sum so far'])}
      <h3>Follow that output through the CUDA kernel</h3>
      <p id="mat-passes"></p>
      <div class="worked-example">
        <pre class="worked-source" id="mat-code-panel" tabindex="0" aria-label="Worked matrix multiplication kernel and launch"><code id="matmul-code"></code></pre>
        ${workedToolbar('mat','Previous matrix multiplication step','Next matrix multiplication step')}
        <div class="worked-body">
          <div class="worked-explanations" id="mat-explanations"></div>
          <p id="mat-block"></p>
          <p>Select a thread to follow its private total. Select a shared slot to show which thread writes it and which threads read it.</p>
          <div class="mat-tiles">
            <section><h4>Threads (x, y)</h4>${grid('threads','Threads in the selected block')}</section>
            <section><h4>Shared tile A</h4>${grid('a-shared','Shared tile A')}</section>
            <section><h4>Shared tile B</h4>${grid('b-shared','Shared tile B')}</section>
          </div>
          <p class="editor-note">A dashed cell marks a padded zero or a thread outside the output. An inset outline marks the thread that wrote a selected slot.</p>
          <p id="mat-slot" aria-live="polite"></p>
          <h4>Private accumulator</h4>
          <p id="mat-total" aria-live="polite"></p>
          ${table('pass-terms','Accumulator updates for four inner indices',['Inner index','A','B','Product','Sum so far'])}
          <h4>Source-level work for the selected block and pass</h4>
          <p>Compare the tiled kernel with a naive dot product that reads both operands from global memory for every valid output. Counts are element operations in the source. Memory transactions, cache behavior and elapsed time require separate measurements.</p>
          ${table('counts','Source-level operations by algorithm',['Operation','Naive','Tiled'])}
        </div>
      </div>
    </details>
  </div>
</section>`;

export const matmulPractical=`<ol id="mat-experiment">
  <li>Choose <strong>5 × 6 times 6 × 7</strong>. Predict the value at <code>out[0, 0]</code>, select <strong>Run</strong>, and find the first value in the first row. Compare it with the full dot product above.</li>
  <li>Try printing a single cell. In <code>main()</code>, add <code>print(result[4, 6])</code> just before <code>return result</code> with the same indentation. Select output cell (4, 6), follow its two passes, and run again. The extra Console line shows the last value. Use the row and column of another valid output to check that cell.</li>
  <li>Choose <strong>4 × 4 times 4 × 4</strong>. Predict and run the first output again. In the worked trace, compare source-level reads for the one full block and pass.</li>
</ol>`;
export const matmulConsole='<p id="mat-observed" role="status" hidden></p>';

const explanations={
  load:['Each thread writes one slot in shared tile A and one in shared tile B. Each load has its own bounds check.',
    'An out-of-range input gets a zero. A thread outside the output can still have a valid input to load.'],
  ready:['All 16 threads reach the first barrier after staging both tiles.',
    'The threads need each other’s writes before reading the shared operands.'],
  multiply:['Each thread reads four pairs of shared operands and adds four products to its private FP32 total.',
    'Threads in the same local row reuse A. Threads in the same local column reuse B. The total carries into the next pass.'],
  reuse:['All 16 threads reach the second barrier after their four additions.',
    'A thread must finish reading the current tiles before another thread can overwrite them in the next pass.'],
  store:['Each thread tests its output row and column. Only a thread inside the output stores its total.',
    'An edge block can have fewer output cells than threads. The output guard comes after both barriers.'],
};
const phases=[['load','Stage A and B'],['ready','Wait for both tiles'],['multiply','Add four products'],['reuse','Wait before reusing the tiles']];
const fmt=value=>String(value).replace(/^-/,'−');
const coord=({x,y})=>`(${x}, ${y})`;

function cells(root,count,columns,interactive){
  root.style.setProperty('--columns',columns);
  const elements=Array.from({length:count},(_,index)=>{
    const cell=document.createElement(interactive?'button':'span');
    if(interactive){cell.type='button';cell.dataset.index=index;}
    return cell;
  });
  root.replaceChildren(...elements);
  return elements;
}

function rows(root,values){
  root.replaceChildren(...values.map(values=>{
    const row=document.createElement('tr');
    for(const [i,value] of values.entries()){
      const cell=document.createElement(i?'td':'th');
      if(!i)cell.scope='row';
      cell.textContent=value;
      row.append(cell);
    }
    return row;
  }));
}

export function matmulVariant(program,starter,{m,n}){
  if(program===starter)return {printed:null};
  const match=/^    print\(result\[(\d+), (\d+)\]\)$/m.exec(program);
  if(!match)return null;
  const row=Number(match[1]),col=Number(match[2]);
  const edit=`    print(result[${row}, ${col}])\n    return result`;
  return row<m&&col<n&&program===starter.replace('    return result',edit)?{printed:{row,col}}:null;
}

export function checkMatmulOutput(output,fixture,printed){
  const {m,n}=fixture.scalars;
  const close=(a,b)=>typeof a==='number'&&Number.isFinite(a)&&Math.abs(a-b)<=1e-6+1e-6*Math.abs(b);
  try {
    const [line,extra,...remaining]=output.trim().split('\n');
    if(!line.startsWith('out = ')||remaining.length||Boolean(printed)!==(extra!==undefined))return false;
    const matrix=JSON.parse(line.slice(6));
    return Array.isArray(matrix)&&matrix.length===m&&matrix.every((row,i)=>Array.isArray(row)&&row.length===n&&
      row.every((value,j)=>close(value,fixture.expected[i*n+j])))&&
      (!printed||extra.trim()!==''&&close(Number(extra),fixture.expected[printed.row*n+printed.col]));
  } catch {return false;}
}

export function mountMatmul({find,lesson,fixture,starter,source,runState}){
  const show=(key,value)=>{const el=find('mat-'+key);if(el.textContent!==value)el.textContent=value;};
  const part=key=>find('mat-'+key);
  const reveal=part('reveal'),panel=part('code-panel');
  const outputs=part('outputs'),threads=part('threads');
  const explanationPanel=part('explanations');
  explanationPanel.innerHTML=Object.entries(explanations).map(([kind,[what,why]])=>
    `<div class="worked-explanation" data-kind="${kind}" aria-hidden="true"><p><strong>What happens?</strong> ${what}</p><p><strong>Why?</strong> ${why}</p></div>`).join('');
  let config,condition,caseId,output=0,thread=0,bx=0,by=0,block,selectedSlot,stages,stage;
  let sourceLines,highlight,inputCells,threadCells,sharedCells;

  const outputSelection=visualSelection(outputs,index=>{
    const {n}=config.scalars;
    const row=Math.floor(index/n),col=index%n;
    output=index;thread=(row%4)*4+col%4;selectedSlot=null;
    selectBlock(Math.floor(col/4),Math.floor(row/4));
    drawDot();drawTrace();
  });
  const threadSelection=visualSelection(threads,index=>{
    thread=index;selectedSlot=null;
    const t=block.threads[index];
    if(t.store){output=t.row*config.scalars.n+t.col;drawDot();}
    drawTrace();
  });
  const sharedSelection=Object.fromEntries(['a','b'].map(side=>[
    side,visualSelection(part(side+'-shared'),index=>{selectedSlot={side,index};drawTrace();}),
  ]));

  function scrollCode(){
    if(!panel.clientHeight||!highlight?.length)return;
    const rect=panel.getBoundingClientRect();
    const first=highlight[0].getBoundingClientRect(),last=highlight.at(-1).getBoundingClientRect();
    if(first.top<rect.top||last.bottom>rect.bottom)panel.scrollTop+=first.top-rect.top-6;
  }
  reveal.addEventListener('toggle',scrollCode);

  const controller=mountSteps(reveal,[],index=>{
    stage=stages[index];
    highlight=stage.lines;
    for(const explanation of explanationPanel.children)explanation.setAttribute('aria-hidden',String(explanation.dataset.kind!==stage.kind));
    sourceLines.forEach(line=>line.classList.toggle('current-line',highlight.includes(line)));
    scrollCode();drawTrace();
  });

  function selectBlock(x,y){
    if(!block||bx!==x||by!==y){
      bx=x;by=y;block=matmulBlock(config,bx,by);
    }
  }

  function drawDot(){
    const {k,n}=config.scalars,row=Math.floor(output/n),col=output%n;
    outputSelection.refresh([output]);
    inputCells.a.forEach((cell,i)=>cell.dataset.match=String(Math.floor(i/k)===row));
    inputCells.b.forEach((cell,i)=>cell.dataset.match=String(i%n===col));
    const terms=dotProduct(config,row,col);
    show('question',`Predict out[${row}, ${col}]. What sum do you get from row ${row} of A and column ${col} of B?`);
    show('operands',`Row ${row} of A contains ${terms.map(t=>t.a).join(', ')}. Column ${col} of B contains ${terms.map(t=>t.b).join(', ')}. Both lists follow inner-index order.`);
    show('dot',`Row ${row} of A and column ${col} of B share ${k} inner indices. Their dot product gives out[${row}, ${col}] = ${fmt(terms.at(-1).total)}.`);
    rows(part('dot-terms'),terms.map(t=>[t.inner,...[t.a,t.b,t.product,t.total].map(fmt)]));
  }

  function drawTrace(){
    const pass=block.passes[stage.pass], hit=selectedSlot&&pass[selectedSlot.side][selectedSlot.index];
    const t=block.threads[thread],work=pass.work[thread];
    const count=pass.counts;
    show('block',`Block (${bx}, ${by}) · pass ${stage.pass+1} of ${block.passes.length} · inner indices ${pass.start}–${pass.start+3} · ${pass.participants} threads at each barrier.`);
    threadCells.forEach((cell,index)=>{
      const owner=block.threads[index];
      cell.dataset.padded=String(!owner.store);
      cell.dataset.producer=String(hit?.producer===index);
      cell.setAttribute('aria-label',`${cell.textContent} · Thread ${coord(owner)} · out[${owner.row}, ${owner.col}]${owner.store?'':' outside output'}${hit?.producer===index?' · writes selected shared slot':''}`);
    });
    threadSelection.refresh(hit?hit.consumers:[thread]);
    for(const side of ['a','b']){
      sharedCells[side].forEach((cell,i)=>{
        const slot=pass[side][i];
        cell.textContent=slot.valid?fmt(slot.value):'0 pad';
        cell.dataset.padded=String(!slot.valid);
        cell.setAttribute('aria-label',`${cell.textContent} · Shared tile ${side.toUpperCase()} [${Math.floor(i/4)}, ${i%4}]`);
      });
      const selected=hit?(selectedSlot.side===side?[selectedSlot.index]:[]):Array.from({length:4},(_,i)=>side==='a'?4*t.y+i:4*i+t.x);
      sharedSelection[side].refresh(selected);
    }
    if(hit){
      const {side,index}=selectedSlot;
      const {m,k,n}=config.scalars;
      const name=side.toUpperCase(),producer=block.threads[hit.producer];
      const readers=hit.consumers.map(i=>coord(block.threads[i])).join(', ');
      const reasons=[];
      if(hit.row>=(side==='a'?m:k))reasons.push(side==='a'?`row ${hit.row} ≥ m (${m})`:`inner index ${hit.row} ≥ k (${k})`);
      if(hit.col>=(side==='a'?k:n))reasons.push(side==='a'?`inner index ${hit.col} ≥ k (${k})`:`column ${hit.col} ≥ n (${n})`);
      const input=`${name}[${hit.row}, ${hit.col}]`;
      const read=hit.valid?`It reads ${input} = ${fmt(hit.value)} from global memory.`:
        `${input} is outside the input (${reasons.join(' and ')}), so the thread writes zero.`;
      show('slot',`Thread ${coord(producer)} writes shared ${name}[${Math.floor(index/4)}, ${index%4}]. ${read} After the first barrier, threads ${readers} read this slot.`);
    } else {
      show('slot',`Thread ${coord(t)} reads shared row ${t.y} of A and shared column ${t.x} of B after the first barrier.`);
    }
    const added=['multiply','reuse','store'].includes(stage.kind);
    const tail=stage.kind==='store'?(t.store?` Stores ${fmt(work.after)} at out[${t.row}, ${t.col}].`:` Skips out[${t.row}, ${t.col}] outside the output.`):'';
    show('total',`Thread ${coord(t)} · total before this pass ${fmt(work.before)}.${added?` After four additions ${fmt(work.after)}.`:' The additions follow the first barrier.'}${tail}`);
    rows(part('pass-terms'),work.terms.map(term=>[
      `${term.inner}${term.padded?' (pad)':''}`,...([term.a,term.b,term.product,term.total].map(value=>added?fmt(value):'—')),
    ]));
    rows(part('counts'),[
      ['Valid global input reads',count.naiveReads,count.reads],
      ['Shared operand reads',0,count.sharedReads],
      ['Shared zero fills',0,count.zeroFills],
      ['Useful products',count.usefulProducts,count.usefulProducts],
      ['Products at padded inner indices for valid outputs',0,count.paddedProducts],
      ['Products by threads outside the output',0,count.outsideOutputProducts],
      ['Output stores after all passes',count.stores,count.stores],
    ]);
  }

  function draw(f){
    config=f;block=null;selectedSlot=null;
    const {m,k,n}=f.scalars;
    if(caseId!==f.id){caseId=f.id;output=0;thread=0;bx=0;by=0;}
    selectBlock(bx,by);
    show('shape',`A is ${m} × ${k} and B is ${k} × ${n}. The product is ${m} × ${n}, one cell for each A row and B column. The inner dimension k = ${k} counts the matched pairs in each dot product.`);
    show('passes',k===4?'With k = 4, one pass covers inner indices 0–3. Each block has 4 × 4 threads.':
      'With k = 6, the two passes start at inner indices 0 and 4. The second pass fills positions 6 and 7 with zeros. Each block has 4 × 4 threads.');
    const outputCells=cells(outputs,m*n,n,true);
    outputCells.forEach((cell,i)=>{
      const y=Math.floor(i/n),x=i%n;
      cell.textContent=`${y}, ${x}`;cell.setAttribute('aria-label',`${cell.textContent} · Output row ${y}, column ${x}`);
    });
    inputCells=Object.fromEntries([['a',m*k,k],['b',k*n,n]].map(([side,count,cols])=>[
      side,cells(part(side+'-input'),count,cols,false),
    ]));
    for(const side of ['a','b'])inputCells[side].forEach((cell,i)=>{cell.textContent=fmt(f.buffers[side].values[i]);});
    threadCells=cells(threads,16,4,true);
    threadCells.forEach((cell,i)=>{cell.textContent=`${i%4}, ${Math.floor(i/4)}`;});
    sharedCells=Object.fromEntries(['a','b'].map(side=>[side,cells(part(side+'-shared'),16,4,true)]));
    const {kernel,host}=splitProgram(source());
    const launch=host.split('\n').find(line=>line.trim().startsWith('kernel[')).trim();
    const code=find('matmul-code');
    code.replaceChildren();
    sourceLines=renderPythonLines(kernel.trimEnd()+'\n\n# Host launch\n'+launch,code);
    const matching=prefix=>sourceLines.filter(line=>line.textContent.trim().startsWith(prefix));
    const posts=matching('cuda.syncthreads()');
    const stageLines={
      load:[...matching('tile_a[ty, tx]'),...matching('tile_b[ty, tx]')],
      ready:[posts[0]],multiply:matching('total +='),reuse:[posts[1]],
      store:[...matching('if row < m and col < n:'),...matching('out[row, col]')],
    };
    stages=block.passes.flatMap((_,pass)=>phases.map(([kind,title])=>({
      kind,pass,title:`Pass ${pass+1} · ${title}`,lines:stageLines[kind],
    })));
    stages.push({kind:'store',pass:block.passes.length-1,title:'Store the output',lines:stageLines.store});
    drawDot();
    controller.setSteps(stages.map(s=>s.title));
  }

  function update(){
    const f=fixture(),program=source();
    const known=matmulVariant(program,starter(),f.scalars);
    const coord=known?.printed;
    show('identity',known?`Open Python · ${f.label} · ${coord?`prints result[${coord.row}, ${coord.col}]`:'starter'}.`:
      'Custom Python is open. Use Editor tools → Restore starter to see the matching matrix and tile trace.');
    part('model').hidden=!known;
    if(known&&condition!==program){condition=program;draw(f);}
    if(!known)condition=undefined;
    const prompt=find('prediction-prompt');
    prompt.textContent=coord?`What value will the extra print line show for result[${coord.row}, ${coord.col}]?`:
      known?caseQuestion('matmul',lesson,f):'What value or matrix will your edited program print?';
    const {busy,failure,result}=runState();
    const current=known&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.';
    part('observed').hidden=!current;
    if(current){
      const {m,n}=f.scalars;
      const value=coord?f.expected[coord.row*n+coord.col]:f.expected[0];
      show('observed',checkMatmulOutput(result.output,f,coord)?
        `The full ${m} × ${n} matrix matches the CPU product. ${coord?`The extra line prints ${fmt(value)} for out[${coord.row}, ${coord.col}].`:`The first value is out[0, 0] = ${fmt(value)}.`}`:
        'The printed values differ from the CPU matrix product. Inspect the Console.');
    }
  }
  update();
  return {update};
}
