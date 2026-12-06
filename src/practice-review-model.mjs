// Production lesson presentation. The accepted scenario calculations and checks
// remain in the curriculum modules; the UI does not simulate their arithmetic.
const label = key => key.replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/([A-Z])([A-Z][a-z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const fmt = value => value == null ? '—' : typeof value==='boolean' ? (value?'Yes':'No') :
  Array.isArray(value) ? '['+value.map(fmt).join(', ')+']' :
  typeof value==='number' ? String(value) : typeof value==='object' ? JSON.stringify(value) : String(value);

export function calculationRows(rows){
 // These are the original values, not an independently computed UI oracle.
 return rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,fmt(v)])));
}
function table(doc, root, rows, keys) {
  const constants=keys.filter(k=>rows.every(r=>JSON.stringify(r[k])===JSON.stringify(rows[0][k])));
  if(constants.length)facts(doc,root,Object.fromEntries(constants.map(k=>[k,rows[0][k]])));
  keys=keys.filter(k=>!constants.includes(k));
  if(!keys.length)return;
  const t=doc.createElement('table'); t.className='practice-calculation-table';
  const compact=keys.length<=4;
  if(compact)t.classList.add('practice-table-compact');
  const head=t.createTHead(), hr=head.insertRow();
  for(const key of compact?keys:[keys[0],'Details']){const th=doc.createElement('th');th.scope='col';th.textContent=label(key);hr.append(th);}
  const body=t.createTBody();
  for(const row of rows){
    const tr=body.insertRow();
    for(const key of compact?keys:[keys[0]]){const td=tr.insertCell();td.dataset.field=label(key);td.textContent=fmt(row[key]);}
    if(!compact){const td=tr.insertCell();td.className='practice-table-detail';for(const key of keys.slice(1)){
      const item=doc.createElement('span');const name=doc.createElement('strong');name.textContent=label(key)+': ';item.append(name,fmt(row[key]));td.append(item);
    }}
  }
  root.append(t);
}
function facts(doc,root,row){
  const dl=doc.createElement('dl');dl.className='practice-facts';
  for(const [key,value] of Object.entries(row)){
    if(key==='tile')continue;
    const pair=doc.createElement('div'),dt=doc.createElement('dt'),dd=doc.createElement('dd');
    dt.textContent=label(key);
    if(Array.isArray(value)&&value.length&&Array.isArray(value[0])&&!Array.isArray(value[0][0])){
      pair.className='practice-matrix-fact';matrix(doc,dd,label(key),value);
    }else dd.textContent=fmt(value);
    pair.append(dt,dd);dl.append(pair);
  }
  root.append(dl);
}
function matrix(doc,root,name,values){
  const figure=doc.createElement('figure'),caption=doc.createElement('figcaption'),grid=doc.createElement('div');
  caption.textContent=name;grid.className='practice-matrix';grid.style.gridTemplateColumns='repeat('+values[0].length+', minmax(0,1fr))';
  const byQuery=/Q-head order|causal recomputation|Q rows/.test(name);
  values.forEach((row,i)=>row.forEach((v,j)=>{
    const cell=doc.createElement('span');cell.textContent=fmt(v);
    cell.setAttribute('aria-label',(byQuery?'Q'+i+', component '+j:'Row '+i+', column '+j)+': '+fmt(v));cell.title=cell.getAttribute('aria-label');
    grid.append(cell);
  }));
  if(byQuery){
    grid.style.gridTemplateColumns='minmax(2.5rem,auto) repeat('+values[0].length+', minmax(0,1fr))';
    for(let i=values.length-1;i>=0;i--){const head=doc.createElement('strong');head.textContent='Q'+i;grid.insertBefore(head,grid.children[i*values[0].length]);}
  }
  figure.append(caption,grid);root.append(figure);
}
export function renderCalculation(root, rows) {
  const doc=root.ownerDocument;root.replaceChildren();
  // Consecutive rows with the same schema compare naturally as a table. When
  // stages differ, keep the named facts together rather than building a sparse grid.
  for(let i=0;i<rows.length;){
    const row=rows[i],keys=Object.keys(row).filter(k=>k!=='tile');let end=i+1;
    while(end<rows.length&&!row.tile&&!rows[end].tile&&JSON.stringify(Object.keys(rows[end]))===JSON.stringify(keys))end++;
    if(row['Phase and step']&&row['After (rank × chunk)']){
      const section=doc.createElement('section');section.className='practice-ring-step';
      const h=doc.createElement('h4');h.textContent=row['Phase and step'];section.append(h);
      if(!rows[i-1]?.['After (rank × chunk)'])matrix(doc,section,'Before · ranks × chunks',JSON.parse(row['Before (rank × chunk)']));
      const messages=doc.createElement('p');messages.textContent=row['Send → receive'];section.append(messages);
      matrix(doc,section,'After · ranks × chunks',JSON.parse(row['After (rank × chunk)']));root.append(section);end=i+1;
    }else if(row.tile){
      const {a,b,k,before,after}=row.tile, group=doc.createElement('div');group.className='practice-mma';
      if(i===0){matrix(doc,group,'A',a);matrix(doc,group,'B',b);matrix(doc,group,'Initial accumulator C',before);root.append(group);}
      const h=doc.createElement('h4');h.textContent='Contribution k = '+k;root.append(h);
      const stage=doc.createElement('div');stage.className='practice-mma-stage';
      facts(doc,stage,{'A column':row['A column'],'B row':row['B row']});matrix(doc,stage,'Accumulator after',after);root.append(stage);
    }else if(end>i+1){table(doc,root,rows.slice(i,end),keys);}
    else facts(doc,root,row);
    i=end;
  }
}

export function mountReviewModel(root,chapter,{slug='',source,extraLink}={}){
  const doc=root.ownerDocument;
  const el=(tag,value,parent=root)=>{const e=doc.createElement(tag);if(value!==undefined)e.textContent=value;parent.append(e);return e;};
  const button=(name,parent,fn)=>{const b=el('button',name,parent);b.type='button';b.className='button';b.addEventListener('click',fn);return b;};
  root.replaceChildren();root.classList.add('practice-model');
  el('h3','Worked calculation');
  if(chapter.intro||chapter.domain){const assumptions=el('section');assumptions.className='advanced-assumptions';el('h4','Assumptions and units',assumptions);if(chapter.intro)el('p',chapter.intro,assumptions);if(chapter.domain)el('p',chapter.domain,assumptions);}
  el('p','Hypothetical inputs and calculations, not GPU measurements or a trace.',root).className='editor-note';
  const region=el('section',undefined);region.className='practice-model-boundary';
  region.setAttribute('aria-label','Calculation cases and results');
  if(slug.startsWith('distributed-'))el('p','For checked answers, use comma-separated decimal or scientific notation. Integers must be exact; decimal tolerance is 1e−12 absolute. Yes/no is case-insensitive.',region);
  const cases=el('div',undefined,region);cases.className='architecture-model-choices';cases.setAttribute('role','group');cases.setAttribute('aria-label','Model case');
  let selected=0,revealed=true,checked=false,picked='';
  const buttons=chapter.scenarios.map((s,i)=>button(s.label,cases,()=>{selected=i;reset();}));
  const question=el('p',undefined,region);question.className='practice-question';
  const inspection=el('div',undefined,region);
  const form=el('section',undefined,region);form.setAttribute('aria-label','Independent challenge');
  const options=el('div',undefined,form);options.className='architecture-model-choices';options.setAttribute('role','group');options.setAttribute('aria-label','Choose eligible instruction');
  const labelNode=el('label',undefined,form),labelText=el('span','Answer',labelNode);
  const answer=el('input',undefined,labelNode);answer.type='text';answer.autocomplete='off';
  const scope=el('p','The checked answer resets when you change calculation cases or reload. Your separate notes are saved.',form);scope.id='model-answer-scope';scope.className='editor-note';answer.setAttribute('aria-describedby',scope.id);
  const check=button('Check answer',form,()=>{
    const s=chapter.scenarios[selected];
    checked=Boolean(s.check?.(s.choices?picked+', '+answer.value:answer.value));
    revealed=checked;
    feedback.textContent=checked?'Correct. Compare your reasoning with the calculation below.':s.hint??s.wrongFeedback??'Not yet. Recheck the quantities and the order of operations.';
    render();
  });
  const feedback=el('p','',form);feedback.setAttribute('role','status');
  const reveal=button('Compare calculation',region,()=>{revealed=true;render();result.focus({preventScroll:true});});
  const result=el('div',undefined,region);result.dataset.modelSummary='';result.className='practice-calculation';result.tabIndex=-1;result.setAttribute('role','region');result.setAttribute('aria-label','Complete calculation');
  const teach=el('p','',region);
  const code=source?el('details',undefined,region):null;
  if(code)el('summary','Reference Python (not run here; native correctness unverified)',code);
  const pre=code?el('pre','',code):null;
  const native=chapter.reference;
  if(native){const p=el('p','Reference: ');const a=el('a',Array.isArray(native)?native[0]:native.split(': https://')[0],p);if(Array.isArray(native))a.href=native[1];else if(native.includes(': https://'))a.href='https://'+native.split(': https://')[1];}
  if(extraLink){const a=el('a',extraLink[0]);a.href=extraLink[1];}
  function invalidate(){checked=false;revealed=false;feedback.textContent='';render();}
  answer.addEventListener('input',invalidate);
  function reset(){
    const s=chapter.scenarios[selected];checked=false;picked='';answer.value='';feedback.textContent='';revealed=selected===0&&!s.check;
    options.replaceChildren();for(const value of s.choices??[]){const b=button(value,options,()=>{picked=value;invalidate();});b.dataset.choice=value;}
    inspection.replaceChildren();for(const item of s.inspect?.()??[]){const p=el('p',undefined,inspection);el('strong',item.label+': ',p);p.append(item.text);}
    if(code){const text=source(s,selected);code.hidden=!text;pre.textContent=text??'';code.open=false;}
    render();
  }
  function render(){
    const s=chapter.scenarios[selected],held=Boolean(s.check);
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
    question.textContent=s.question??'';question.hidden=!question.textContent;
    form.hidden=!held;form.inert=!held;answer.disabled=!held;check.disabled=!held;
    options.hidden=!s.choices;options.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.choice===picked)));
    labelText.textContent=s.answerLabel??'Independent answer';answer.inputMode=s.inputMode??'text';
    reveal.hidden=held||revealed;
    result.hidden=!revealed||held&&!checked;
    if(result.hidden){result.replaceChildren();delete result.dataset.rows;teach.textContent='';teach.hidden=true;return;}
    renderCalculation(result,s.rows());result.dataset.rows=JSON.stringify(calculationRows(s.rows()));
    teach.textContent=s.teachBack??'';teach.hidden=!teach.textContent;
  }
  reset();
  return ()=>root.replaceChildren();
}
