import {splitProgram, joinProgram, standaloneProgram} from './host-program.mjs';

export const gridStep = 'cuda.gridDim.x * cuda.blockDim.x';
export const blockStep = 'cuda.blockDim.x';

// Enumerate visits to logical indices. This makes no claim about thread scheduling.
export function visitsForLaunch(n, blocks, width, stride) {
  const threads = [];
  const owners = Array.from({length:n}, () => []);
  const launched = blocks * width;
  for (let first = 0; first < launched; first++) {
    const visits = [];
    for (let i = first; i < n; i += stride) {
      visits.push(i);
      owners[i].push(first);
    }
    threads.push({first, block:Math.floor(first/width), local:first%width, visits});
  }
  const counts = owners.map(visitors=>visitors.length);
  const active = threads.filter(t=>t.visits.length>0).length;
  return {threads, owners, counts, active, launched, total:counts.reduce((sum,count)=>sum+count,0),
    missed:counts.filter(c=>c===0).length, once:counts.filter(c=>c===1).length,
    repeated:counts.filter(c=>c>1).length};
}

// The counting kernel is added to the host section of the complete file. It can
// be applied without installing a new shared kernel across the starter cases.
function countingProgram(kernel, fixture, width, expression) {
  const n = fixture.scalars.n;
  const diagnostic = {...fixture, threads:[width], args:['out','n'],
    buffers:{out:{values:Array(n).fill(0), shape:[n], dtype:'int32'}}};
  const {host} = splitProgram(standaloneProgram(kernel,diagnostic));
  const counter = `@cuda.jit
def count_visits(out, n):
    first = cuda.grid(1)
    stride = ${expression}
    for i in range(first, n, stride):
        cuda.atomic.add(out, i, 1)

`;
  return joinProgram(kernel,counter+host.replace('    kernel[','    count_visits['));
}

export function stridePrograms(starter, fixture) {
  const programs = new Map();
  const n = fixture.scalars.n;
  const originalKernel = splitProgram(starter).kernel;
  const multiply = {grid:originalKernel, block:originalKernel.replace('    stride = '+gridStep,'    stride = '+blockStep)};
  const widths = n===35 ? [8,4] : n===9 ? [2,1] : [fixture.threads[0]];
  for (const width of widths) for (const rule of ['grid','block']) {
    const blocks = fixture.blocks[0], stride = (rule==='grid'?blocks:1)*width;
    const expression = rule==='grid' ? gridStep : blockStep;
    const description = {n,blocks,width,stride,rule,expression,inputs:fixture.buffers.values.values,
      model:visitsForLaunch(n,blocks,width,stride)};
    const source = standaloneProgram(multiply[rule],{...fixture,threads:[width]});
    programs.set(source,{...description,source,kind:'multiply',sharedRule:rule,launch:`kernel[${blocks}, ${width}]`});
    for (const sharedRule of ['grid','block']) {
      const source = countingProgram(multiply[sharedRule],fixture,width,expression);
      programs.set(source,{...description,source,kind:'count',sharedRule,launch:`count_visits[${blocks}, ${width}]`});
    }
  }
  return programs;
}

export const strideEvidenceIndex=n=>n===7?6:n===9?3:7;

export function stridePrediction(p) {
  if (!p) return {
    question:'What do you expect your edited program to print?',
    evidence:'The visit model covers the supplied programs. Read the open Python and compare your prediction with its output.',
  };
  const context = `With ${p.n} elements, ${p.blocks} blocks × ${p.width} threads and stride ${p.stride}`;
  const counterIndex = strideEvidenceIndex(p.n);
  if (p.kind==='count') return {
    question:`${context}, what will the visit counter print at out[${counterIndex}]? Which threads reach that element?`,
    evidence:'',
  };
  if (p.n===9) return {
    question:`${context}, which indices does global thread 1 visit? What will it write?`,
    evidence:p.rule==='block'?'Several threads can reach the same position. Use the separate counter to investigate repeated visits.':'Inputs are [1, 2, 3, 4, 5, 6, 7, 8, 9]. Add the stride until the index reaches 9 or more. Compare the predicted positions in the Console.',
  };
  if (p.n===7) return {
    question:`${context}, how many threads enter the loop? What happens to global thread 7?`,
    evidence:'Use the first index and the loop limit. The printed array shows results for the seven elements.',
  };
  return {
    question:`${context}, which indices does global thread 3 visit? ${p.rule==='block'?`Which of those indices does global thread ${p.width+3} also visit?`:'What values will it write?'}`,
    evidence:p.rule==='block'
      ?'Overlapping stores form a data race. Threads can write the same value, so the multiplication output cannot establish unique ownership. Try Count visits for direct evidence.'
      :'The loop adds the stride after each visit and stops before the array length. Check the values in the Console.',
  };
}

export function strideObservation(program, printed, selected) {
  const {kind, model, inputs} = program;
  const value = printed[selected];
  if (kind==='count') {
    const expected = model.counts[selected];
    const reading = `GPGPU-Sim printed ${value} for the visit counter at index ${selected}.`;
    if (value!==expected) return reading+` The source model counts ${expected}. The values disagree. Check the Console and open Python.`;
    const disagreement = model.counts.findIndex((count,i)=>count!==printed[i]);
    const agreement=reading+` The source model also counts ${expected} here.`;
    if (disagreement!==-1) return agreement+` At index ${disagreement}, the printed counter and model disagree.`;
    if (expected>1) return agreement+' The separate counter shows repeated visits even when multiplication prints the expected value.';
    return agreement;
  }
  const reference = inputs[selected]*2;
  const reading = `GPGPU-Sim printed out[${selected}] = ${value}. Twice the input is ${reference}.`;
  const count = model.counts[selected];
  if (count>1) return reading+` The source allows ${count} threads to write here. These competing stores form a data race. Use the atomic counter to measure visits.`
    +(value===reference?'':' The printed value disagrees with the arithmetic reference.');
  return value===reference ? reading+' The source maps this element to one thread.'
    : reading+' The printed value disagrees with the arithmetic reference. Check the Console and open Python.';
}
