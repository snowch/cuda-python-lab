// Source-derived logical dependencies, never a hardware schedule or a simulator trace.
export function syncDebugTrace(n,fallback=-1,mode='valid'){
  if(![7,8].includes(n)||![-1,-9].includes(fallback)||!['valid','early-return','missing-write','live-bypass'].includes(mode))return null;
  const blocks=Array.from({length:2},(_,block)=>{
    const lanes=Array.from({length:4},(_,lane)=>{
      const index=4*block+lane,active=index<n;
      const participation=active||mode==='valid'||mode==='missing-write'?'arrives':
        mode==='early-return'?'exited':'live-bypass';
      return {block,lane,index,active,slot:lane,writes:active||mode==='valid'||mode==='live-bypass',
        participation,arrives:participation==='arrives',readSlot:active?(lane+1)%4:null};
    });
    const slots=lanes.map(row=>({slot:row.lane,producer:row.lane,index:row.index,
      value:row.writes?(row.active?row.index:fallback):null,kind:row.writes?(row.active?'index':'fallback'):'missing'}));
    const allArrive=lanes.every(row=>row.arrives);
    const hasLiveBypass=lanes.some(row=>row.participation==='live-bypass');
    const hasExit=lanes.some(row=>row.participation==='exited');
    // This categorizes the modeled paths, not whether a barrier actually completes.
    const barrierParticipation=hasLiveBypass?'live-nonuniform':hasExit?'exited-lane':'all-arrive';
    for(const row of lanes){
      const read=row.active?slots[row.readSlot]:null;
      row.readProducer=read?.producer??null;
      row.readValue=read?.value??null;
      row.destination=row.active?row.index:null;
      row.missingDependency=Boolean(read&&read.kind==='missing');
    }
    // Exited lanes alone do not establish an invalid barrier. Separate missing
    // data from live nonuniform participation; with either defect we withhold
    // the affected block's output, even when some slot values are known.
    const dataComplete=lanes.every(r=>!r.missingDependency);
    const defined=dataComplete&&!hasLiveBypass;
    for(const row of lanes)row.output=defined&&row.active?row.readValue:null;
    return {block,lanes,slots,allArrive,barrierParticipation,hasLiveBypass,hasExit,dataComplete,defined};
  });
  const defined=blocks.every(b=>b.defined);
  return {n,fallback,mode,blocks,defined,output:defined?blocks.flatMap(b=>b.lanes.filter(r=>r.active).map(r=>r.output)):null};
}
export function syncOutputMatches(stdout,expected){
  if(!expected||!stdout.startsWith('out = '))return false;
  try{const values=JSON.parse(stdout.slice(6));return Array.isArray(values)&&values.length===expected.length&&values.every((v,i)=>Number.isInteger(v)&&v===expected[i]);}catch{return false;}
}
