// One source-level snapshot per phase. Each block has independent scratch storage.
export function reductionTrace(fixture) {
  const {threads,blocks,scalars,buffers}=fixture;
  const width=threads[0], blockCount=blocks[0], values=buffers.values.values;
  if(threads.length!==1 || blocks.length!==1 || ![1,2,4,8,16,32].includes(width) ||
     values.length!==scalars.n || blockCount!==Math.ceil(values.length/width) || blockCount<1) {
    throw new RangeError('Reduction trace requires full power-of-two blocks of at most 32 lanes and enough blocks for the inputs.');
  }
  let slots=Array.from({length:blockCount},()=>Array.from({length:width},()=>({value:null,origins:[]})));
  const stages=[{kind:'allocate',title:'Reserve scratch',slots}];
  slots=slots.map((block,b)=>block.map((_,lane)=>{
    const index=b*width+lane;
    return {value:index<values.length?values[index]:0,origins:index<values.length?[index]:[]};
  }));
  stages.push({kind:'load',title:'Load inputs or zero',slots});
  const participants=Array.from({length:width},(_,lane)=>lane);
  stages.push({kind:'barrier',title:'Initial barrier',slots,participants});
  for(let distance=width/2;distance>=1;distance/=2){
    const before=slots;
    slots=before.map(block=>block.map((cell,lane)=>{
      if(lane>=distance)return cell;
      const partner=block[lane+distance];
      return {value:Math.fround(cell.value+partner.value),origins:[...cell.origins,...partner.origins].sort((a,b)=>a-b)};
    }));
    stages.push({kind:'add',title:`Add at distance ${distance}`,distance,slots,before});
    stages.push({kind:'barrier',title:`Barrier after distance ${distance}`,distance,slots,participants});
  }
  const partials=slots.map(block=>block[0].value);
  stages.push({kind:'store',title:'Write block partials',slots,partials});
  return {width,blockCount,values,stages,partials,reference:reductionReference(values,width)};
}

// Independent sequential CPU reference for the supplied exactly representable inputs.
export function reductionReference(values,width) {
  const partials=[];
  for(let offset=0;offset<values.length;offset+=width){
    partials.push(values.slice(offset,offset+width).reduce((sum,value)=>sum+value,0));
  }
  return {partials,total:values.reduce((sum,value)=>sum+value,0)};
}

export function checkReduction(output,reference) {
  const lines=output.trim().split('\n');
  if(lines.length!==1 || !lines[0].startsWith('out = '))return false;
  let values;
  try { values=JSON.parse(lines[0].slice(6)); } catch { return false; }
  return Array.isArray(values) && values.length===reference.partials.length &&
    values.every((value,index)=>value===reference.partials[index]);
}
