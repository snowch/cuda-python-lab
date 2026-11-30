// Source-derived logical dependencies, never a hardware schedule or a simulator trace.
export function syncDebugTrace(n,fallback=-1,mode='valid'){
  if(![7,8].includes(n)||![-1,-9].includes(fallback)||!['valid','early-return','missing-write'].includes(mode))return null;
  const blocks=Array.from({length:2},(_,block)=>{
    const lanes=Array.from({length:4},(_,lane)=>{
      const index=4*block+lane,active=index<n;
      return {block,lane,index,active,slot:lane,writes:active||mode==='valid',
        arrives:active||mode!=='early-return',readSlot:active?(lane+1)%4:null};
    });
    const slots=lanes.map(row=>({slot:row.lane,producer:row.lane,index:row.index,
      value:row.writes?(row.active?row.index:fallback):null,kind:row.writes?(row.active?'index':'fallback'):'missing'}));
    const allArrive=lanes.every(row=>row.arrives);
    for(const row of lanes){
      const read=row.active?slots[row.readSlot]:null;
      row.readProducer=read?.producer??null;
      // No post-barrier prediction when participation is nonuniform, even if a slot exists.
      row.output=!read||!allArrive||read.kind==='missing'?null:read.value;
      row.destination=row.active?row.index:null;
      row.missingDependency=Boolean(read&&read.kind==='missing');
    }
    return {block,lanes,slots,allArrive};
  });
  const defined=blocks.every(b=>b.allArrive&&b.lanes.every(r=>!r.missingDependency));
  return {n,fallback,mode,blocks,defined,output:defined?blocks.flatMap(b=>b.lanes.filter(r=>r.active).map(r=>r.output)):null};
}
export function syncOutputMatches(stdout,expected){
  if(!expected||!stdout.startsWith('out = '))return false;
  try{const values=JSON.parse(stdout.slice(6));return Array.isArray(values)&&values.length===expected.length&&values.every((v,i)=>Number.isInteger(v)&&v===expected[i]);}catch{return false;}
}
