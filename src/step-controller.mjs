// The same local title/count/Previous/Next convention as Lesson 1.
export const workedToolbar=(prefix,prevLabel,nextLabel)=>`<div class="worked-toolbar">
  <strong id="${prefix}-stage" data-step-title></strong>
  <div class="worked-controls" role="group" aria-label="Worked example">
    <button class="button" data-prev type="button" aria-label="${prevLabel}">Previous</button>
    <span id="${prefix}-count" data-step-count aria-live="polite"></span>
    <button class="button primary" data-next type="button" aria-label="${nextLabel}">Next</button>
  </div>
</div>`;

export function mountSteps(root, titles, render) {
  const title=root.querySelector('[data-step-title]'), count=root.querySelector('[data-step-count]');
  const prev=root.querySelector('[data-prev]'), next=root.querySelector('[data-next]');
  let index=0;
  function show(value) {
    if(!titles.length)return;
    index=Math.max(0,Math.min(titles.length-1,value));
    title.textContent=titles[index];count.textContent=(index+1)+' / '+titles.length;
    prev.setAttribute('aria-disabled',String(index===0));
    next.setAttribute('aria-disabled',String(index===titles.length-1));
    render(index);
  }
  prev.onclick=()=>{if(index>0)show(index-1);};
  next.onclick=()=>{if(index<titles.length-1)show(index+1);};
  function setSteps(steps,emptyTitle='Select a thread') {
    titles=steps;index=0;
    if(steps.length)show(0);
    else {
      title.textContent=emptyTitle;count.textContent='—';
      prev.setAttribute('aria-disabled','true');next.setAttribute('aria-disabled','true');
    }
  }
  setSteps(titles);
  return {reset:()=>show(0),setSteps};
}
