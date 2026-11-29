import {address,sectors} from './coalescing-model.mjs';

export function gatherAccesses({values,indices,n,threads,direct=false}) {
  if(!Number.isInteger(n)||n<0||!Number.isInteger(threads)||threads<n||threads>32)return null;
  const positions=Array.from({length:n},(_,i)=>direct?i:indices[i]);
  if(positions.some(i=>!Number.isInteger(i)||i<0||i>=values.length))return null;

  const consumers=Array.from({length:values.length},()=>[]);
  const lanes=Array.from({length:threads},(_,lane)=>{
    if(lane>=n)return {lane,active:false};
    const position=positions[lane];
    consumers[position].push(lane);
    return {lane,active:true,value:values[position],index:direct?null:address(0,lane,1),
      read:address(0,position,1),write:address(0,lane,1)};
  });
  const active=lanes.filter(lane=>lane.active);
  return {lanes,consumers,output:active.map(lane=>lane.value),
    indexSectors:sectors(active.flatMap(lane=>lane.index?[lane.index]:[])),
    valueSectors:sectors(active.map(lane=>lane.read)),outputSectors:sectors(active.map(lane=>lane.write))};
}

export function gatherOutputMatches(stdout,expected) {
  if(!stdout.startsWith('out = '))return false;
  try {
    const values=JSON.parse(stdout.slice(6));
    return Array.isArray(values)&&values.length===expected.length&&values.every((value,i)=>value===expected[i]);
  } catch {
    return false;
  }
}
