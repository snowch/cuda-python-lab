// The selected relationships and keyboard focus are separate: a reverse
// selection can highlight multiple owners while retaining one tab stop.
export function visualSelection(root,select) {
  const buttons=()=>[...root.querySelectorAll('button[data-index]')];
  let cursor=0;
  function refresh(selected) {
    const items=buttons();
    const preferred=selected.length===1?selected[0]:selected.includes(cursor)?cursor:selected[0];
    if(preferred!==undefined)cursor=preferred;
    if(!items.some(b=>Number(b.dataset.index)===cursor))cursor=Number(items[0]?.dataset.index);
    for(const b of items){
      const i=Number(b.dataset.index);
      b.tabIndex=i===cursor?0:-1;
      b.setAttribute('aria-pressed',String(selected.includes(i)));
    }
  }
  root.onclick=e=>{
    const b=e.target.closest('button[data-index]');
    if(!b||!root.contains(b))return;
    cursor=Number(b.dataset.index);select(cursor);
  };
  root.onkeydown=e=>{
    const b=e.target.closest('button[data-index]');
    if(!b)return;
    const items=buttons(), i=items.indexOf(b);
    const cols=getComputedStyle(b.parentElement).gridTemplateColumns.split(' ').length;
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols};
    const target=e.key==='Home'?0:e.key==='End'?items.length-1:Object.hasOwn(delta,e.key)?Math.max(0,Math.min(items.length-1,i+delta[e.key])):null;
    if(target===null)return;
    e.preventDefault();cursor=Number(items[target].dataset.index);select(cursor);
    const next=items[target];next.focus({preventScroll:true});
    // The local walkthrough toolbar stays visible while its diagram scrolls.
    // Keep keyboard focus below it, moving the page only when a target would
    // otherwise be obscured or outside the viewport.
    const rect=next.getBoundingClientRect(),toolbar=root.closest('.worked-example')?.querySelector('.worked-toolbar');
    const obstruction=toolbar?.getBoundingClientRect();
    const top=obstruction&&obstruction.top<=1?Math.max(0,obstruction.bottom):0;
    const gap=4;
    if(rect.top<top+gap)window.scrollBy(0,rect.top-top-gap);
    else if(rect.bottom>innerHeight-gap)window.scrollBy(0,rect.bottom-innerHeight+gap);
  };
  return {refresh};
}
export function drawThreads(root,blocks,width,guard) {
  root.replaceChildren();
  for(let block=0;block<blocks;block++){
    const section=document.createElement('section'),label=document.createElement('h4'),grid=document.createElement('div');
    section.className='logical-block';label.textContent=`Block ${block} · global ${block*width}–${(block+1)*width-1}`;
    grid.className='logical-tiles';grid.setAttribute('role','group');grid.setAttribute('aria-label','Block '+block+' threads');
    for(let local=0;local<width;local++){
      const i=block*width+local,button=document.createElement('button'),number=document.createElement('strong'),global=document.createElement('small');
      button.type='button';button.dataset.index=i;button.dataset.guard=guard(i)?'active':'skip';
      button.setAttribute('aria-label',`${local} i ${i} · Block ${block}, thread ${local}, global ${i}, ${guard(i)?'active':'skips access'}`);
      number.textContent=local;global.textContent='i '+i;button.append(number," ",global);grid.append(button);
    }
    section.append(label,grid);root.append(section);
  }
}
