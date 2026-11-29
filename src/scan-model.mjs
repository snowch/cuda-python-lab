// Source-level states of the authored one-block int32 scan.
export function scanTrace(fixture) {
  const {threads,blocks,scalars,buffers}=fixture;
  const width=threads[0], values=buffers.values.values;
  if(threads.length!==1 || blocks.length!==1 || blocks[0]!==1 ||
     ![1,2,4,8,16,32].includes(width) ||
     values.length!==scalars.n || values.length<1 || values.length>width) {
    throw new RangeError('Scan requires one power-of-two block of at most 32 lanes covering the inputs.');
  }
  const lanes=Array.from({length:width},(_,lane)=>lane);
  let scratch=lanes.map(lane=>values[lane]??0);
  const stages=[
    {kind:'load',title:'Load inputs or zero',scratch},
    {kind:'initial',title:'Initial barrier',scratch,participants:lanes},
  ];
  for(let distance=1;distance<width;distance*=2){
    const before=scratch;
    const reads=lanes.map(lane=>lane>=distance?lane-distance:null);
    const previous=reads.map(slot=>slot===null?0:before[slot]);
    const context={distance,reads,previous,before};
    stages.push({kind:'read',title:`Read at distance ${distance}`,scratch,...context});
    stages.push({kind:'readBarrier',title:`Read barrier · ${distance}`,scratch,participants:lanes,...context});
    scratch=before.map((value,lane)=>(value+previous[lane])|0);
    stages.push({kind:'update',title:`Update at distance ${distance}`,scratch,...context});
    stages.push({kind:'writeBarrier',title:`Write barrier · ${distance}`,scratch,participants:lanes,...context});
  }
  const output=scratch.slice(0,values.length);
  stages.push({kind:'store',title:'Write running totals',scratch,output});
  return {width,values,stages,output};
}

export function scanReference(values) {
  let total=0;
  return values.map(value=>total=(total+value)|0);
}

export function stablePositions(flags) {
  if(flags.some(flag=>flag!==0&&flag!==1))throw new RangeError('Keep flags must be 0 or 1.');
  const retained=[];
  const destinations=flags.map((flag,index)=>{
    if(flag===0)return null;
    retained.push(index);
    return retained.length-1;
  });
  return {destinations,retained};
}

export function checkScanOutput(output,reference) {
  const prefix='out = ';
  if(!output.startsWith(prefix))return false;
  let values;
  try {values=JSON.parse(output.slice(prefix.length));} catch {return false;}
  return Array.isArray(values) && values.length===reference.length &&
    values.every((value,index)=>value===reference[index]);
}
