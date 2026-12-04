import assert from "node:assert/strict";
export async function verifyVisual(model,s,step){
 const visual=model.locator("[data-model-visual]"),v=s.visual?.(step);
 if(!v){assert.equal(await visual.isVisible(),false);return false;}
 assert.ok(await visual.isVisible());
 if(v.type==="topology"){
  const graph=visual.locator("[data-topology-path]");
  assert.equal(await graph.getAttribute("data-topology-path"),v.hops.map(h=>h.name).join(" then "));
  const hops=graph.locator("[data-hop]");
  assert.deepEqual(await hops.evaluateAll(es=>es.map(e=>[e.dataset.hop,e.dataset.active])),v.hops.map((h,i)=>[h.name,String(v.active===i)]));
  const nodes=graph.locator("[data-node]");
  assert.deepEqual(await nodes.allTextContents(),["GPU A",...(v.hops.length?v.hops.map(h=>h.name.endsWith("Host")?"Host":"GPU B"):["GPU B"])]);
  for(const h of v.hops)assert.match(await graph.innerText(),new RegExp(h.bytes+" B"));
  const geometry=await graph.locator(":scope > *").evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}}));
  for(let i=1;i<geometry.length;i++)assert.ok(geometry[i].top>=geometry[i-1].bottom-.5,"nonoverlapping node/edge rows");
 }else{
  const grid=visual.locator("[data-ring-phase]");
  assert.equal(await grid.getAttribute("data-ring-phase"),v.phase);assert.equal(await grid.getAttribute("data-ring-step"),String(v.step));
  for(const [rank,chunks] of v.before.entries()){
   const card=grid.locator('[data-rank="'+rank+'"]');
   const send=v.messages.find(m=>m.from===rank),recv=v.messages.find(m=>m.to===rank);
   assert.match(await card.innerText(),new RegExp("Send chunk "+send.chunk+" → rank "+send.to));
   assert.match(await card.innerText(),new RegExp("receive chunk "+recv.chunk+" ← rank "+recv.from));
   for(const [chunk,prior] of chunks.entries()){
    const cell=card.locator('[data-chunk="'+chunk+'"]');
    assert.ok((await cell.innerText()).includes(JSON.stringify(prior)+" → "+JSON.stringify(v.after[rank][chunk])));
    assert.equal(await cell.getAttribute("data-sent"),String(send.chunk===chunk));assert.equal(await cell.getAttribute("data-received"),String(recv.chunk===chunk));
   }
  }
 }
 return true;
}
