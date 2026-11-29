export function histogramReference(tokens, binCount) {
  const counts = Array(binCount).fill(0);
  for (const token of tokens) counts[token]++;
  return {counts, total:counts.reduce((sum,count)=>sum+count,0)};
}

export function histogramMapping(tokens, binCount, blockWidth) {
  const bins = Array.from({length:binCount},()=>[]);
  const threads = tokens.map((bin,index)=>{
    bins[bin].push(index);
    return {index, bin, block:Math.floor(index/blockWidth), lane:index%blockWidth};
  });
  return {bins, threads};
}

export function startSchedule(atomic = false) {
  return {
    atomic, counter:0, history:[],
    threads:Array.from({length:2},()=>({next:atomic?'add':'read', local:null})),
  };
}

export function scheduleAction(state, index, action) {
  const thread = state.threads[index];
  if (!thread?.next || thread.next !== action) return state;
  const local = action === 'read' ? state.counter+1 : thread.local;
  const counter = action === 'add' ? state.counter+1 : action === 'write' ? local : state.counter;
  const threads = [...state.threads];
  threads[index] = {next:action==='read'?'write':null, local};
  return {
    ...state, counter, threads,
    history:[...state.history,{index, action, before:state.counter, counter, local}],
  };
}

export function classifyHistogramOutput(output, reference, atomic) {
  const match = /^counts = \[\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\]$/.exec(output.trim());
  if (!match) return null;
  const counts = match.slice(1).map(Number);
  const expected = reference.counts;
  const matches = counts.every((count,index)=>count===expected[index]);
  const plausible = counts.every((count,index)=>count<=expected[index] && (count>0 || expected[index]===0));
  return {counts, total:counts.reduce((sum,count)=>sum+count,0), matches, valid:atomic?matches:plausible};
}
