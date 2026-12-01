import {address,sectors,laneAccesses,transposeWarp,transposePrediction,transposeObservation} from './coalescing-model.mjs';
import {lessons} from './course.mjs';
import {variant} from './guided-experiments.mjs';
import {renderPythonLines} from './editor.mjs';

const options = numbers => numbers.map(n=>'<option>'+n+'</option>').join('');
const select = (id,label,numbers) => '<label>'+label+'<select id="'+id+'">'+options(numbers)+'</select></label>';
const laneButtons = Array.from({length:32},(_,i)=>'<button type="button" aria-pressed="false" data-index="'+i+'">'+i+'</button>').join('');
const buttons = Array.from({length:12},(_,i)=>'<button type="button" aria-label="'+(i+1)+', cell '+Math.floor(i/4)+', '+i%4+'" aria-pressed="false" data-index="'+i+'">'+(i+1)+'</button>').join('');

export const coalescingMarkup = `<section class="reading sector-lesson" aria-labelledby="layout-title">
  <h2 id="layout-title">From array indices to addresses</h2>
  <p>In a row-major array, each row is stored contiguously, followed by the next row. A float32 occupies four bytes. Select an element of this 3 × 4 array.</p>
  <div class="sector-layout">
    <div><h3>Array values</h3><div class="sector-matrix" id="sector-matrix" role="group" aria-label="Select an array cell">${buttons}</div></div>
    <div><h3>Selected element in memory</h3><p id="layout-address" aria-live="polite"></p><div id="layout-bytes" class="sector-chips" aria-label="Four byte offsets"></div></div>
  </div>
  <p>These offsets are relative to the array's start. An absolute byte address is the base address plus the offset. Array shape describes the data; launch shape describes the threads.</p>
  <h2>Threads work in warps</h2>
  <p>A streaming multiprocessor (SM) runs thread blocks. A warp is a group of 32 thread positions (lanes) on NVIDIA GPUs. A block can contain several warps; unused lanes in a partial warp or lanes that fail a guard do not make that access. For a 2D block, the local linear thread index is <code>x + y × blockDim.x</code>. Divide by 32 and round down for the warp number; the remainder is the lane.</p>
  <div class="sector-schedule" aria-label="Illustrative scheduler choice">
    <div><strong>Warp A</strong><span>Eligible · instruction ready</span></div>
    <div><strong>Warp B</strong><span>Waiting · operand not ready</span></div>
    <div><strong>Issue</strong><span>One instruction from A</span></div>
  </div>
  <p>Warps resident on an SM have resources assigned to them. The scheduler can issue an instruction from an eligible warp while another waits. This is one possible choice, not a timeline or a fixed latency model.</p>
  <h2>Group one instruction's addresses</h2>
  <p>A sector spans 32 bytes, starting at a multiple of 32. An aligned array starts on one of those boundaries. Eight adjacent float32 values can fit in one sector. <strong>Coalescing</strong> groups a warp's memory accesses so an instruction can use fewer sectors when addresses are close together. Count distinct sector numbers: round down (base address + byte offset) / 32. Try changing the stride (distance in words between neighboring lanes) or the base.</p>
  <div class="sector-controls">
    ${select('linear-count','Active lanes',[8,32])}
    ${select('linear-stride','Stride (words)',[1,2,4,8,32])}
    <label>Illustrative base<select id="linear-base"><option value="0">Aligned (0)</option><option value="4">Offset by 4 bytes</option></select></label>
  </div>
  <p>Select a lane to inspect its address. With the keyboard, use arrow keys between tiles.</p>
  <div class="sector-lanes" id="linear-lanes" role="group" aria-label="Inspect instruction lane">${laneButtons}</div>
  <p id="linear-address" aria-live="polite"></p>
  <p class="sector-count" id="linear-total" aria-live="polite"></p>
  <div class="sector-chips" id="linear-sectors" aria-label="Touched sectors"></div>
  <p>Each numbered tile is a distinct sector, not a count of memory transactions. The selected lane's sector is outlined. This model uses one four-byte access per active lane, not measured traffic or timing.</p>
  <div class="sector-check"><h3>Predict a new address</h3><p>With stride 2 and base +4 bytes, lane 7 reads word 14. Which sector contains it?</p>
    <div class="actions" id="sector-quiz" role="group" aria-label="Choose a sector">${[0,1,2,7].map(n=>'<button type="button" class="button" aria-pressed="false">'+n+'</button>').join('')}</div>
    <p id="sector-quiz-feedback" role="status"></p></div>
  <h2>Read and write a transpose</h2>
  <p>Use the same address calculation on the CUDA starter. <code>cuda.grid(2)</code> returns two global indices: x (column) and y (row). For example, in block (0, 0), local thread (7, 0) gets column 7, row 0. A transpose swaps row and column. Each active thread reads one element and writes it at the swapped coordinates. The pitch is the distance between row starts, in four-byte words here; the input and output have different row lengths.</p>
  <div class="worked-source sector-code" tabindex="0" role="region" aria-label="Transpose kernel excerpt"><code id="sector-code"></code></div>
  <p id="sector-case"></p>
  <div class="sector-controls">
    <label>Model case<select id="sector-example"><option value="wide">8 × 32</option><option value="narrow">5 × 13</option></select></label>
    <label>Block x<select id="sector-block-x"></select></label>
    <label>Block y<select id="sector-block-y"></select></label>
    <label>Count lanes<select id="sector-group"><option value="8">First 8</option><option value="32">All 32</option></select></label>
  </div>
  <p id="sector-shapes"></p>
  <p>For the 8 × 32 case, choose block (0, 0) and compare lanes 0 and 7. Predict which access will touch more sectors before revealing the writes. For the 5 × 13 case, predict how many read sectors contain words 60–64, then choose block (1, 1) and compare the read count. A dashed border means the guard prevents access.</p>
  <div class="sector-lanes" id="sector-lanes" role="group" aria-label="Inspect warp lane">${laneButtons}</div>
  <p id="sector-lane" aria-live="polite"></p>
  <p id="sector-why"></p>
  <div class="sector-group">
    <div><h3>Read values</h3><p id="sector-read-address"></p><strong id="sector-read-count"></strong><div id="sector-read-chips" class="sector-chips"></div><div class="actions"><button type="button" class="button" id="sector-reveal" aria-expanded="false" aria-controls="sector-write">Show writes</button></div></div>
    <div id="sector-write" hidden><h3>Write out</h3><p id="sector-write-address"></p><strong id="sector-write-count"></strong><div id="sector-write-chips" class="sector-chips"></div></div>
  </div>
  <p>Both buffers are assumed sector-aligned. Count distinct sector numbers separately for each instruction and buffer. The first eight lanes are a subset of the warp, not a separately issued instruction. Different addresses can share a sector. Actual traffic depends on compiled instructions and caches; these counts are not GPGPU-Sim measurements.</p>
  <details><summary>All selected lane addresses</summary><pre id="sector-all" class="sector-address-list" tabindex="0"></pre></details>
</section>`;

export const coalescingPractical = `<p>Choose <strong>8 rows × 32 columns</strong>. Predict where the chosen input value will appear, then run the complete program and check the printed matrix. In <code>main()</code>, add <code>print(result[:8, 0])</code> just before <code>return result</code> and run again. The slice selects the first eight elements of input row 0, now in output column 0.</p>
<p>Choose <strong>5 rows × 13 columns</strong>, predict the output coordinate and value for this case, then run the starter and check the printed matrix. A correct transpose does not imply good address grouping. Diagnose the claim that consecutive input columns also produce consecutive output addresses: compare the first eight lanes of block (0, 0) in the 8 × 32 model. The output row changes with each input column. The 5 × 13 edge case also shows why a consecutive set of words can cross a sector boundary. Sector predictions are checked in the model above, not in Console. The model’s case selector does not edit the program; use the starter case here to switch the actual experiment.</p>
<p class="editor-note">The browser execution timeline cannot measure warp memory transactions. Use the calculated sectors to diagnose address grouping; the optional native GPU investigation can measure traffic.</p>
<details><summary>Try a new address calculation</summary>
  <p>Four neighboring lanes read float32 words 6, 7, 8 and 9 in an aligned array. Does one sector contain every word? How would moving the start to word 4 change the count?</p>
  <details><summary>Check your reasoning</summary><p>Words 6 and 7 are in sector 0; words 8 and 9 are in sector 1. Words 4–7 fit in sector 0. The four values still occupy 16 bytes, but their grouping changes.</p></details>
</details>`;

export function mountCoalescing({find,starter,fixture,source,runState}) {
  const show=(id,value)=>{if(find(id).textContent!==value)find(id).textContent=value;};
  const val=id=>Number(find(id).value);
  const fill=(id,count)=>{
    const el=find(id), previous=Number(el.value);
    el.innerHTML=options(Array.from({length:count},(_,i)=>i));
    el.value=String(Math.min(previous,count-1));
  };
  const chips=(id,items,selected)=> {
    find(id).replaceChildren(...items.map(n=>{
      const el=document.createElement('span'); el.textContent=n;
      if(n===selected){el.className='sector-selected';el.setAttribute('aria-label','Selected '+n);}
      return el;
    }));
  };
  // One selected item is the tab stop. Arrow keys move through the visible
  // objects, matching the actual grid column count after responsive reflow.
  function selectGrid(id,selected) {
    find(id).querySelectorAll('button').forEach((b,j)=>{
      b.setAttribute('aria-pressed',String(selected===j));
      b.tabIndex=selected===j?0:-1;
    });
  }
  function bindGrid(id,selectItem) {
    const root=find(id);
    root.onclick=e=>{if(e.target.matches('button:not([hidden])'))selectItem(Number(e.target.dataset.index));};
    root.onkeydown=e=>{
      if(!e.target.matches('button'))return;
      const visible=[...root.querySelectorAll('button:not([hidden])')];
      const i=visible.indexOf(e.target),cols=getComputedStyle(root).gridTemplateColumns.split(' ').length;
      const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols};
      const next=e.key==='Home'?0:e.key==='End'?visible.length-1:
        Object.hasOwn(offsets,e.key)?Math.max(0,Math.min(visible.length-1,i+offsets[e.key])):null;
      if(next===null)return;
      e.preventDefault();
      selectItem(Number(visible[next].dataset.index));
      const bounds=visible[next].getBoundingClientRect();
      visible[next].focus({preventScroll:bounds.top>=0 && bounds.bottom<=window.innerHeight});
    };
  }
  function cell(i) {
    selectGrid('sector-matrix',i);
    const r=Math.floor(i/4),c=i%4,a=address(r,c,4);
    show('layout-address',`[${r}, ${c}]: ${r} × 4 + ${c} = ${a.word} words; ${a.word} × 4 = ${a.byte} bytes.`);
    chips('layout-bytes',Array.from({length:4},(_,j)=>a.byte+j));
  }
  bindGrid('sector-matrix',cell);
  cell(6);
  let linearLane=0;
  function linear() {
    const count=val('linear-count'), stride=val('linear-stride'),base=val('linear-base');
    linearLane=Math.min(linearLane,count-1);
    find('linear-lanes').querySelectorAll('button').forEach((b,i)=>{
      b.hidden=i>=count;
      b.setAttribute('aria-label','Lane '+i);
    });
    selectGrid('linear-lanes',linearLane);
    const accesses=laneAccesses(count,stride,base), a=accesses[linearLane], touched=sectors(accesses);
    show('linear-address',`Lane ${a.lane}: word ${a.word}, byte offset ${a.byte}, address ${base+a.byte}, sector ${a.sector}.`);
    show('linear-total',`${count} active lanes · ${touched.length} distinct sector${touched.length===1?'':'s'}`);
    chips('linear-sectors',touched,a.sector);
  }
  ['linear-count','linear-stride','linear-base'].forEach(id=>find(id).onchange=linear);
  bindGrid('linear-lanes',i=>{linearLane=i;linear();});
  linear();
  find('sector-quiz').onclick=e=>{
    if(!e.target.matches('button'))return;
    find('sector-quiz').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===e.target)));
    show('sector-quiz-feedback',(e.target.textContent==='1'?'Correct. ':'Try again. ')+'14 × 4 + 4 = 60 bytes. Sector 1 spans bytes 32–63.');
  };
  let selected=0, lastFixture, example, rendered;
  function modelCase() {
    const authored=lessons.coalescing.cases.find(c=>c.id===find('sector-example').value);
    example={...authored.scalars,width:authored.threads[0],height:authored.threads[1]};
    fill('sector-block-x',Math.ceil(example.cols/example.width));
    fill('sector-block-y',Math.ceil(example.rows/example.height));
    selected=0; model();
  }
  function model() {
    const {rows,cols,width,height}=example, count=val('sector-group');
    const lanes=transposeWarp({...example,blockX:val('sector-block-x'),blockY:val('sector-block-y')});
    const a=lanes[selected], active=lanes.slice(0,count).filter(l=>l.active);
    rendered?.forEach((line,i)=>line.classList.toggle('current-line',i===(a.active?2:1)));
    show('sector-shapes',`Input ${rows} × ${cols} (pitch ${cols} words); output ${cols} × ${rows} (pitch ${rows} words). Block ${width} × ${height}, warp 0.`);
    selectGrid('sector-lanes',selected);
    find('sector-lanes').querySelectorAll('button').forEach((b,i)=>{
      const l=lanes[i]; b.textContent=i;
      b.setAttribute('aria-label',`Lane ${i}, ${l.active?'active':'guarded'}${i>=count?', outside counted group':''}`);
      b.classList.toggle('sector-inactive',!l.active); b.classList.toggle('sector-outside',i>=count);
    });
    show('sector-lane',`Lane ${selected}: local (${a.x}, ${a.y}), global column ${a.col}, row ${a.row}. `+
      (a.active?'Passes guard.':'Fails guard: no read or write.')+(selected>=count?' Outside counted group.':''));
    show('sector-why',a.active
      ? 'Why? The assignment swaps indices. Neighboring input columns become different output rows.'
      : 'Why? The guard prevents memory accesses outside the input and transposed output.');
    for(const [kind,pitch,row,col] of [['read',cols,a.row,a.col],['write',rows,a.col,a.row]]) {
      const access=a[kind], touched=sectors(active.map(l=>l[kind]));
      show('sector-'+kind+'-address',access?`[${row}, ${col}]: ${row} × ${pitch} + ${col} = word ${access.word}; byte ${access.byte}; sector ${access.sector}.`:'No access.');
      show('sector-'+kind+'-count',`${active.length} active lanes · ${touched.length} sector${touched.length===1?'':'s'}`);
      chips('sector-'+kind+'-chips',touched,selected<count?access?.sector:undefined);
    }
    show('sector-all',lanes.slice(0,count).map(l=>`${l.lane}: ${l.active?`read word ${l.read.word} / sector ${l.read.sector}`+(!find('sector-write').hidden?`; write word ${l.write.word} / sector ${l.write.sector}`:''):'no access'}`).join('\n'));
  }
  find('sector-example').onchange=modelCase;
  ['sector-block-x','sector-block-y','sector-group'].forEach(id=>find(id).onchange=model);
  bindGrid('sector-lanes',i=>{selected=i;model();});
  find('sector-reveal').onclick=()=>{
    const hidden=find('sector-write').hidden;
    find('sector-write').hidden=!hidden;
    find('sector-reveal').setAttribute('aria-expanded',String(hidden));
    show('sector-reveal',hidden?'Hide writes':'Show writes');
    model();
  };
  function update() {
    const current=fixture();
    if(lastFixture!==current) {
      lastFixture=current; find('sector-example').value=current.id;
      const code=find('sector-code');code.replaceChildren();
      const lines=starter().split('\n').filter(l=>/col, row = cuda.grid|if row < rows|out\[col, row\] =/.test(l));
      rendered=renderPythonLines(lines.map(l=>l.slice(4)).join('\n'),code);
      modelCase();
    }
    const program=source(), base=starter(), slice=program===variant(base,['column']), known=program===base||slice;
    show('sector-case',known?'Model of the supplied starter kernel. Choose either authored shape independently of the editable program below.':'Fixed starter model: your edited program may use different addresses, launch settings or output.');
    show('prediction-prompt',transposePrediction(current.scalars.rows,current.scalars.cols,known?(slice?'slice':'starter'):'custom'));
    const {busy,failure,result}=runState();
    const valid=known&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===current.id&&result.status==='Ran in GPGPU-Sim.';
    find('coalescing-observed').hidden=!valid;
    show('coalescing-observed',valid?transposeObservation(result.output,current.scalars.rows,current.scalars.cols,slice):'');
  }
  update();
  return {update};
}
