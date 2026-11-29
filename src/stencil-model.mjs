const width=8;

export function stencilAccesses({values,n,threads,blocks,shared,omitLeft=false}) {
  if(!Array.isArray(values)||n!==values.length||n<1||
    values.includes(undefined)||values.some(value=>typeof value!=='number'||!Number.isFinite(Math.fround(value)))||
    threads!==width||blocks!==Math.ceil(n/width)||typeof shared!=='boolean'||
    typeof omitLeft!=='boolean'||(omitLeft&&!shared))return null;

  const tiles=Array.from({length:blocks},(_,block)=>{
    const first=block*width;
    const slots=Array.from({length:width+2},(_,slot)=>{
      const index=first+slot-1;
      const kind=slot===0?'left':slot===width+1?'right':'center';
      const producer=Math.max(0,Math.min(slot-1,width-1));
      const reason=kind==='left'&&omitLeft?'omitted':index<0||index>=n?'boundary':null;
      return {slot,index,kind,producer,reason,value:reason?0:Math.fround(values[index]),consumers:[]};
    });
    const lanes=Array.from({length:width},(_,lane)=>{
      const index=first+lane;
      if(index>=n)return {lane,index,active:false,slots:[],output:null};
      const neighbors=slots.slice(lane,lane+3);
      for(const entry of neighbors)entry.consumers.push(index);
      const [left,center,right]=neighbors.map(entry=>entry.value);
      // The direct branch's literals promote the additions to float64. The shared branch adds float32 slots.
      const firstSum=shared?Math.fround(left+center):left+center;
      return {lane,index,active:true,slots:neighbors.map(entry=>entry.slot),output:Math.fround(firstSum+right)};
    });
    return {block,first,lanes,slots};
  });

  const output=tiles.flatMap(tile=>tile.lanes.filter(lane=>lane.active).map(lane=>lane.output));
  const slots=tiles.flatMap(tile=>tile.slots);
  const directReads=2*Math.max(n-1,0)+n;
  const stagedReads=slots.filter(slot=>!slot.reason).length;
  return {tiles,output,counts:{directReads,inputReads:shared?stagedReads:directReads,
    zeroWrites:shared?slots.length-stagedReads:0,sharedWrites:shared?slots.length:0,
    sharedReads:shared?3*n:0,outputWrites:n}};
}

export function stencilOutputMatches(stdout,expected) {
  if(!stdout.startsWith('out = '))return false;
  try {
    const values=JSON.parse(stdout.slice(6));
    return Array.isArray(values)&&values.length===expected.length&&values.every((value,i)=>value===expected[i]);
  } catch {
    return false;
  }
}
