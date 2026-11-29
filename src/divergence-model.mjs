// Source-level lane membership, not an execution trace or a scheduling model.
export const alternatingValues=()=>Array.from({length:64},(_,i)=>i%2?i+1:-(i+1));
export function groupedValues(){const values=alternatingValues();return [...values.filter(x=>x<0),...values.filter(x=>x>=0)];}
export const olderGroupedValues=()=>Array.from({length:64},(_,i)=>(i+1)*(i<32?-1:1));
export function laneMasks(values){
  if(values.length!==64)throw new Error('Expected two full 32-lane warps.');
  const lanes=values.map((input,index)=>({index,block:Math.floor(index/32),lane:index%32,input,negative:input<0,output:input<0?input/4:input}));
  const warps=[0,1].map(block=>{
    const members=lanes.slice(block*32,block*32+32),negative=members.filter(l=>l.negative).length;
    return {block,lanes:members,negative,positive:32-negative,mixed:negative>0&&negative<32};
  });
  return {lanes,warps,mixedWarps:warps.filter(w=>w.mixed).length};
}
export function checkDivergence(output,values,counted){
  const model=laneMasks(values),lines=output.trim().split('\n');
  if(!lines[0].startsWith('out = '))return false;
  let actual;try{actual=JSON.parse(lines[0].slice(6));}catch{return false;}
  return Array.isArray(actual)&&actual.length===64&&actual.every((x,i)=>x===model.lanes[i].output)&&lines.length===(counted?2:1)&&(!counted||lines[1]===model.warps.map(w=>w.negative).join(' '));
}
// Show only actual emitted lines. Instruction predicates may guard bounds or
// implement the source condition; the excerpt is not a lane activity trace.
export function ptxEvidence(ptx){return ptx.split('\n').map(s=>s.trim()).filter(s=>/^(?:@!?%p\w*\s+\S+|setp\.[\w.]+|bra(?:\.[\w.]+)?)\s/.test(s));}
