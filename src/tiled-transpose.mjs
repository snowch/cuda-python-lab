import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {caseQuestion,variant} from './guided-experiments.mjs';
import {transposeReference} from './coalescing-model.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';
import {visualSelection} from './visual-selection.mjs';
import {tileThreads,tileBanks,wideReadBanks} from './tiled-transpose-model.mjs';

const stages=[
  {title:'Load the tile',lines:['if row < rows and col < cols:','tile[ty, tx] = values[row, col]'],
    what:'Each thread within the input bounds reads one value from global memory and writes it to shared memory at tile[ty, tx]. Threads outside the input skip both accesses.',
    why:'Neighboring threads along x load neighboring columns. A skipped load leaves the corresponding slot unset.'},
  {title:'Wait at the barrier',lines:['cuda.syncthreads()'],
    what:'All 64 threads in the block reach the barrier, including threads that skipped their load.',
    why:'A writer may need a slot loaded by another thread. The barrier makes those shared writes visible before the reads.'},
  {title:'Read and write',lines:['if out_row < cols and out_col < rows:','out[out_row, out_col] = tile[tx, ty]'],
    what:'A valid output thread reads tile[tx, ty] from shared memory with its local coordinates swapped, then writes the value to global memory.',
    why:'The input is transposed, and neighboring output threads along x write neighboring output columns.'},
];

const buttons=(prefix,labels)=>`<div class="tile-switch" role="group" aria-label="${prefix}">${labels.map(([id,label])=>`<button class="button" type="button" id="tile-${id}" aria-pressed="false">${label}</button>`).join('')}</div>`;

export const tiledMarkup=`<section class="value-trace tiled-trace" aria-labelledby="tile-title">
  <h2 id="tile-title">Which threads move a value?</h2>
  <div id="tiled-transpose-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="tile-identity" role="status"></p>
  <div id="tile-model">
    <p>A tile is a rectangular part of a matrix. Each block stages an 8 × 8 tile in its own shared array. Thread coordinates are (x, y): x selects a column and y a row. Array indices are [row, column]. A valid input thread writes tile[ty, tx]; after the common block barrier a valid output thread reads tile[tx, ty]. On an edge tile, the input and output guards test their respective matrix bounds.</p>
    <p>In Block (0, 0), Thread (2, 0) writes <code>out[0, 2]</code>. Which thread loaded that value?</p>
    <details id="tile-owner-check">
      <summary>Reveal and explore the tile</summary>
      <p>Select a block and then a cell to follow a value. Use the arrow keys to move within a tile. Thread coordinates are (x, y). Array indices are [row, column].</p>
      <div class="worked-example">
        <pre class="worked-source" id="tile-code-panel" tabindex="0" aria-label="Worked tiled transpose kernel and launch"><code id="tiled-transpose-code"></code></pre>
        ${workedToolbar('tile','Previous transpose step','Next transpose step')}
        <div class="worked-body">
          <div class="worked-explanations" id="tile-explanations"></div>
          <div class="logical-tiles" id="tile-blocks" role="group" aria-label="Select a block"></div>
          <p id="tile-block-note"></p>
          <div class="tile-matrices">
            ${[['input','Input tile'],['shared','Shared tile'],['output','Output tile']].map(([id,label])=>`<section><h3>${label}</h3><div id="tile-${id}" class="tile-grid" role="group" aria-label="${label}"></div></section>`).join('')}
          </div>
          <p class="editor-note">A dash marks a cell outside the array. A question mark marks a shared slot with no load. A dot marks a pending output. Pad marks an unused word at the end of a shared row.</p>
          <p id="tile-selected" aria-live="polite"></p>
        </div>
      </div>
    </details>

    <section class="logical-block tile-banks" aria-labelledby="tile-banks-title">
      <h3 id="tile-banks-title">Compare shared-memory banks for a whole warp</h3>
      <p>Coalescing describes how global-memory requests group by address. Here we model shared-memory banks. In this simplified 32-bank model, aligned FP32 values occupy one four-byte word. A slot’s word offset is row × pitch + column. Its bank is that offset modulo 32. Pitch is the number of words per row, including padding.</p>
      <p>Distinct words in the same bank compete during one warp instruction. A read of the same word by several lanes can be broadcast. The number of banks used and the largest number of distinct words in one bank describe different aspects of the pattern.</p>
      <p>While loading the tile, the kernel writes <code>tile[ty, tx]</code> in shared memory. After the barrier, it reads <code>tile[tx, ty]</code> in shared memory before storing the result in global memory.</p>
      <p>For Warp 0 of Block (0, 0), predict how adding one padding word per row changes the number of banks used and the maximum distinct words per bank. Consider the shared write and the transposed shared read separately.</p>
      <details id="tile-bank-check">
        <summary>Reveal and explore the first warp</summary>
        ${buttons('Select a shared-memory instruction',[['bank-write','Shared write (tile load)'],['bank-read','Transposed shared read']])}
        ${buttons('Select a warp',[['warp-0','Warp 0'],['warp-1','Warp 1']])}
        <p class="editor-note">The lane order advances x first. Select a pitch to inspect its lane and bank map. This comparison changes only the model. The editor identity above shows the program’s padding.</p>
        <div id="tile-pitches" class="tile-switch" role="group" aria-label="Choose a modeled row pitch">
          <button class="button" id="tile-pitch-8" type="button" aria-pressed="false"><strong></strong> <small></small></button>
          <button class="button" id="tile-pitch-9" type="button" aria-pressed="false"><strong></strong> <small></small></button>
        </div>
        <p id="tile-bank-takeaway">For Warp 0 of Block (0, 0) in the 8-wide tile, padding spreads the transposed shared read across 29 banks instead of 16, with a maximum of two distinct words per bank at either pitch. For the shared write, the maximum rises from one to two. A larger number of banks used does not by itself establish less contention or faster execution.</p>
        <p id="tile-active-lanes"></p>
        <h4>Lanes and word offsets</h4>
        <div class="logical-tiles" id="tile-bank-lanes" role="group" aria-label="Lanes and word offsets"></div>
        <h4>Banks and distinct words</h4>
        <div class="logical-tiles" id="tile-bank-groups" role="group" aria-label="Banks and distinct word counts"></div>
        <p id="tile-bank-selected" aria-live="polite"></p>
        <p class="editor-note">These counts describe modeled addresses and guards. The browser Console reports program values.</p>
      </details>
    </section>
  </div>
  <section class="logical-block tile-wide" aria-labelledby="tile-wide-title">
    <h3 id="tile-wide-title">Illustration with a 32-wide tile</h3>
    <p>In this separate example, one warp reads a column of a 32-wide tile. Compare where its 32 addresses land. The browser starter uses an 8-wide tile.</p>
    ${buttons('Illustrative pitch',[['wide-32','Pitch 32'],['wide-33','Pitch 33']])}
    <p id="tile-wide-summary" aria-live="polite"></p>
    <p id="tile-wide-takeaway">Here, adding one padding word per row reduces the modeled maximum from 32 distinct words per bank to one.</p>
    <ol id="tile-wide-banks" class="tile-wide-banks" aria-label="Distinct words at each illustrative bank"></ol>
  </section>
</section>`;

export const tiledPractical=`<ol id="tile-experiment">
  <li>Choose <strong>8 rows × 8 columns</strong>. Start with <code>PADDING = 1</code>. In <code>main()</code>, insert <code>print(result[0, 2])</code> just before <code>return result</code>, with the same indentation. Predict the value and select <strong>Run</strong>.</li>
  <li>Open <strong>Reveal and explore the first warp</strong>. Keep Block (0, 0) and choose Warp 0. Compare both pitches for <strong>Shared write (tile load)</strong> and <strong>Transposed shared read</strong>. For Thread (2, 0), the shared read is tile[2, 0]. Predict its word offset (2 × pitch) and bank at each pitch, then change <code>PADDING = 1</code> to <code>PADDING = 0</code> in the editor and run again. Compare the full printed values and the modeled offsets.</li>
  <li>Choose <strong>11 rows × 13 columns</strong> and use <strong>Editor tools → Restore starter</strong> to open the padded version. Open <strong>Reveal and explore the tile</strong> if closed. Select Block (1, 1) and step to <strong>Read and write</strong>. Select <code>out[12, 10]</code> in the output tile, then run and check that value.</li>
</ol>
<details><summary>Try a new shared read</summary><p>In a full block, Thread (3, 1) reads tile[3, 1]. Which word and bank does it read at pitch 9 and pitch 8?</p><details><summary>Check your reasoning</summary><p>Pitch 9: word 28, bank 28. Pitch 8: word 25, bank 25. Both values use the modeled 32-bank, four-byte-word assumption; neither is a measured bank conflict.</p></details></details>
<p class="editor-note">Native traffic and bank-conflict measurements need supported hardware and tools. Browser operation intervals do not measure them.</p>`;
export const tiledConsole='<p id="tile-observed" role="status" hidden></p>';

function grid(root,count){
  root.replaceChildren(...Array.from({length:count},(_,index)=>{
    const button=document.createElement('button');
    button.type='button';button.dataset.index=index;
    button.append(document.createElement('strong'),' ',document.createElement('small'));
    return button;
  }));
  return [...root.children];
}

function label(button,title,value,description=''){
  button.children[0].textContent=title;
  button.children[1].textContent=value;
  button.setAttribute('aria-label',[title,value,description].filter(Boolean).join(' '));
}

export function tiledVariant(source,starter){
  for(const print of [false,true])for(const pad of [1,0]){
    const edits=[...(print?['coordinate']:[]),...(pad===0?['unpad']:[])];
    if(source===variant(starter,edits))return {print,pad};
  }
  return null;
}

export function checkTiledOutput(output,rows,cols,printed){
  try{
    const [first,value,...extra]=output.trim().split('\n');
    const ref=transposeReference(rows,cols);
    return first.startsWith('out = ')&&JSON.stringify(JSON.parse(first.slice(6)))===JSON.stringify(ref)
      && extra.length===0 && (printed?value!==undefined&&Number(value)===ref[0][2]:value===undefined);
  }catch{return false;}
}

export function mountTiled({find,lesson,fixture,starter,source,runState}){
  const show=(id,text)=>{const element=find(id);if(element.textContent!==text)element.textContent=text;};
  const control=(id,active)=>find(id).setAttribute('aria-pressed',String(active));
  const cells=['input','shared','output'];
  let block=0,pair=16,stage=0,warp=0,phase='read',pitch=9,wide=32,chosenLane=2,chosenBank=null;
  let threads,config,identity,currentPad,condition,lines,descriptions,tiles={};
  const panel=find('tile-code-panel');
  const code=find('tiled-transpose-code');
  const owner=find('tile-owner-check');
  function scrollActiveCode(){
    if(!owner.open||!panel.clientHeight)return;
    const active=code.querySelectorAll('.current-line');
    const rect=panel.getBoundingClientRect(),top=active[0].getBoundingClientRect().top-rect.top;
    if(top<0||active[active.length-1].getBoundingClientRect().bottom>rect.bottom)panel.scrollTop+=top-8;
  }
  owner.addEventListener('toggle',scrollActiveCode);
  const blockSelection=visualSelection(find('tile-blocks'),index=>{block=index;drawBlock();});
  const tileSelections=Object.fromEntries(cells.map(id=>[id,visualSelection(find('tile-'+id),index=>{
    if(id==='shared'&&index%(8+currentPad)===8)return;
    pair=id==='input'?index:id==='shared'?Math.floor(index/(8+currentPad))*8+index%(8+currentPad):(index%8)*8+Math.floor(index/8);
    showTiles();
  })]));
  const laneTiles=grid(find('tile-bank-lanes'),32), bankTiles=grid(find('tile-bank-groups'),32);
  const laneSelection=visualSelection(find('tile-bank-lanes'),index=>{chosenLane=index;chosenBank=null;showBanks();});
  const bankSelection=visualSelection(find('tile-bank-groups'),index=>{chosenBank=index;chosenLane=null;showBanks();});
  const controller=mountSteps(owner,[],index=>{
    stage=index;
    const active=lines.filter(line=>stages[stage].lines.includes(line.textContent.trim()));
    lines.forEach(line=>line.classList.toggle('current-line',active.includes(line)));
    scrollActiveCode();
    descriptions.forEach((element,i)=>element.setAttribute('aria-hidden',String(i!==index)));
    showTiles();
  });

  function showTiles(){
    const localRow=Math.floor(pair/8),localCol=pair%8;
    const loader=threads[pair],writer=threads[localCol*8+localRow];
    for(const id of cells){
      const stride=id==='shared'?8+currentPad:8;
      tiles[id].forEach((button,index)=>{
        const y=Math.floor(index/stride),x=index%stride;
        let value,coord,role='';
        if(id==='shared'&&x===8){value='Pad';coord=`Shared [${y}, ${x}]`;role='Unused padding';}
        else if(id==='output'){
          const t=threads[y*8+x];
          coord=`Output [${t.outRow}, ${t.outCol}]`;
          value=t.store?(stage===2?threads[t.loader].value:'·'):'—';
          role=t.store?(stage===2?'Written':'Pending'):'Outside array';
        } else {
          const t=threads[y*8+x];
          coord=id==='shared'?`Shared [${y}, ${x}]`:`Input [${t.row}, ${t.col}]`;
          value=t.load?t.value:id==='shared'?'?':'—';
          role=t.load?'':id==='shared'?'Unset · no load':'Outside array';
        }
        label(button,String(value),'',coord+' '+role);
        button.dataset.kind=role||'value';
      });
    }
    tileSelections.input.refresh([pair]);
    tileSelections.shared.refresh([localRow*(8+currentPad)+localCol]);
    tileSelections.output.refresh([localCol*8+localRow]);
    const start=loader.load? `Loader (${loader.x}, ${loader.y}) stages input [${loader.row}, ${loader.col}] = ${loader.value} in tile[${localRow}, ${localCol}].`
      : `Loader (${loader.x}, ${loader.y}) skips input [${loader.row}, ${loader.col}] outside the array. tile[${localRow}, ${localCol}] stays unset.`;
    const end=writer.store? ` After the barrier, writer (${writer.x}, ${writer.y}) reads this slot and writes out[${writer.outRow}, ${writer.outCol}].`
      : ` Writer (${writer.x}, ${writer.y}) skips out[${writer.outRow}, ${writer.outCol}] outside the output.`;
    show('tile-selected',start+end);
  }

  function showBanks(){
    const models=[8,9].map(rowPitch=>tileBanks(threads,warp,phase,rowPitch));
    const selected=models[pitch-8];
    [8,9].forEach((rowPitch,index)=>{
      const button=find('tile-pitch-'+rowPitch),model=models[index];
      label(button,`Pitch ${rowPitch} · pad ${rowPitch-8}`,`${model.used} ${model.used===1?'bank':'banks'} · max ${model.max} ${model.max===1?'word':'words'} per bank`);
      control('tile-pitch-'+rowPitch,pitch===rowPitch);
    });
    control('tile-warp-0',warp===0);control('tile-warp-1',warp===1);
    control('tile-bank-write',phase==='load');control('tile-bank-read',phase==='read');
    const active=selected.lanes.filter(({word})=>word!==null).length;
    show('tile-active-lanes',`Block (${block%config.gridX}, ${Math.floor(block/config.gridX)}) · Warp ${warp} · ${active}/32 active.`);
    selected.lanes.forEach(({word,bank},lane)=>{
      const t=threads[32*warp+lane];
      label(laneTiles[lane],`Lane ${lane}`,word===null?'Guarded':`Word ${word} · bank ${bank}`,`Thread (${t.x}, ${t.y})`);
      laneTiles[lane].dataset.guard=word===null?'skip':'active';
    });
    selected.banks.forEach(({words,lanes},bank)=>label(bankTiles[bank],`Bank ${bank}`,`${words.length} ${words.length===1?'word':'words'}`,lanes.length?`Offsets ${words.join(', ')}`:''));
    const bank=chosenBank ?? selected.lanes[chosenLane]?.bank;
    laneSelection.refresh(chosenLane===null?(selected.banks[bank]?.lanes??[]):[chosenLane]);
    bankSelection.refresh(bank==null?[]:[bank]);
    const group=selected.banks[bank];
    const detail=group? `Bank ${bank} receives ${group.words.length} distinct ${group.words.length===1?'word':'words'}${group.words.length?` (${group.words.join(', ')}) from lanes ${group.lanes.join(', ')}`:''}.`
      : `Lane ${chosenLane} skips this access at the matrix edge.`;
    show('tile-bank-selected',(chosenLane!==null&&group?`Lane ${chosenLane} requests word ${selected.lanes[chosenLane].word}. `:'')+detail);
  }

  function drawBlock(){
    const bx=block%config.gridX,by=Math.floor(block/config.gridX);
    threads=tileThreads(config.rows,config.cols,config.values,bx,by);
    blockSelection.refresh([block]);
    show('tile-block-note',`Block (${bx}, ${by}) · ${threads.filter(t=>t.load).length} loads and ${threads.filter(t=>t.store).length} stores. All ${threads.length} threads reach the barrier.`);
    showTiles();
    showBanks();
  }

  function renderWide(){
    const model=wideReadBanks(wide);
    [32,33].forEach(value=>control('tile-wide-'+value,value===wide));
    show('tile-wide-summary',`Pitch ${wide} · ${model.used} ${model.used===1?'bank':'banks'} used · maximum ${model.max} distinct ${model.max===1?'word':'words'} per bank.`);
    find('tile-wide-banks').replaceChildren(...model.banks.map(({words},bank)=>{
      const cell=document.createElement('li');
      cell.textContent=`Bank ${bank}: ${words.length}`;
      cell.dataset.used=String(words.length>0);
      return cell;
    }));
  }
  [32,33].forEach(value=>find('tile-wide-'+value).onclick=()=>{wide=value;renderWide();});
  [8,9].forEach(value=>find('tile-pitch-'+value).onclick=()=>{pitch=value;showBanks();});
  [0,1].forEach(value=>find('tile-warp-'+value).onclick=()=>{warp=value;showBanks();});
  for(const [id,value] of [['write','load'],['read','read']]){
    find('tile-bank-'+id).onclick=()=>{phase=value;showBanks();};
  }
  renderWide();

  function draw(f,known){
    const {rows,cols}=f.scalars;
    config={rows,cols,gridX:f.blocks[0],values:f.buffers.values.values};
    const newCase=f.id!==identity;
    if(newCase){block=0;pair=16;warp=0;phase='read';chosenLane=2;chosenBank=null;}
    if(currentPad!==known.pad||newCase)pitch=8+known.pad;
    currentPad=known.pad;identity=f.id;
    const blocks=grid(find('tile-blocks'),f.blocks[0]*f.blocks[1]);
    blocks.forEach((button,index)=>label(button,`Block (${index%f.blocks[0]}, ${Math.floor(index/f.blocks[0])})`,''));
    for(const id of cells){
      tiles[id]=grid(find('tile-'+id),id==='shared'?8*(8+currentPad):64);
      find('tile-'+id).style.setProperty('--columns',id==='shared'?8+currentPad:8);
      if(id==='shared')tiles[id].forEach((button,index)=>{
        if(index%(8+currentPad)===8)button.setAttribute('aria-disabled','true');
      });
    }
    code.replaceChildren();
    const {kernel,host}=splitProgram(source());
    const launch=host.split('\n').find(line=>line.trim().startsWith('kernel[')).trim();
    lines=renderPythonLines(kernel.trimEnd()+'\n\n# Host launch\n'+launch,code);
    descriptions=stages.map(({what,why})=>{
      const element=document.createElement('div');element.className='worked-explanation';
      for(const [heading,message] of [['What happens?',what],['Why?',why]]){
        const p=document.createElement('p'),strong=document.createElement('strong');
        strong.textContent=heading;p.append(strong,' '+message);element.append(p);
      }
      return element;
    });
    find('tile-explanations').replaceChildren(...descriptions);
    drawBlock();controller.setSteps(stages.map(s=>s.title));
  }

  function update(){
    const f=fixture(),program=source();
    const known=tiledVariant(program,starter());
    show('tile-identity',known?`Open Python · ${f.label} · PADDING = ${known.pad}${known.print?' · value print':''}.`:
      'Custom Python is open. Restore the starter to see the matching tile and warp models.');
    find('tile-model').hidden=!known;
    if(known&&condition!==program){condition=program;draw(f,known);}
    if(!known)condition=undefined;
    show('prediction-prompt',known?caseQuestion('tiled-transpose',lesson,f):'What value or matrix will your edited program print?');
    const {busy,failure,result}=runState();
    const current=known&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.';
    find('tile-observed').hidden=!current;
    if(current){
      const {rows,cols}=f.scalars, match=checkTiledOutput(result.output,rows,cols,known.print);
      show('tile-observed',match?
        `The full ${cols} × ${rows} output matches the CPU transpose.${known.print?` The extra line prints out[0, 2] = ${2*cols+1}.`:f.id==='edges'?' The last value is out[12, 10] = 143.':''} The bank view calculates addresses separately; equal output values do not establish equal physical traffic or performance.`:
        'The printed values differ from the CPU transpose reference. Inspect the Console.');
    }
  }
  update();
  return {update};
}
