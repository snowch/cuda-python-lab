export const laneCount=32;
const distances=[16,8,4,2,1];
const fp=Math.fround;
const add=(a,b)=>fp(a+b);

function reduceTree(seed,operation){
  let scratch=seed;
  return distances.map(distance=>{
    const before=scratch;
    scratch=before.map((value,lane)=>lane<distance?operation(value,before[lane+distance]):value);
    return {distance,before,after:scratch};
  });
}

export function softmaxRow(scores){
  const visits=Array.from({length:laneCount},(_,lane)=>{
    const columns=[];
    for(let col=lane;col<scores.length;col+=laneCount)columns.push(col);
    return columns;
  });
  const initialMax=visits.map(columns=>columns.reduce((value,col)=>Math.max(value,scores[col]),-Infinity));
  const maxTree=reduceTree(initialMax,Math.max);
  const finalMax=maxTree.at(-1).after;
  const max=finalMax[0];
  const shifted=scores.map(score=>fp(score-max));
  const exp=shifted.map(score=>fp(Math.exp(score)));
  const initialSum=visits.map(columns=>columns.reduce((total,col)=>add(total,exp[col]),0));
  const sumTree=reduceTree(initialSum,add);
  const finalSum=sumTree.at(-1).after;
  const denominator=finalSum[0];
  const probabilities=exp.map(value=>fp(value/denominator));
  const stages=[
    {kind:'seedMax',before:Array(laneCount).fill(null),after:initialMax},
    ...maxTree.map(step=>({kind:'max',...step})),
    {kind:'capture',before:finalMax,after:finalMax},
    {kind:'seedSum',before:finalMax,after:initialSum},
    ...sumTree.map(step=>({kind:'sum',...step})),
    {kind:'store',before:finalSum,after:finalSum},
  ];
  return {visits,initialMax,initialSum,max,shifted,exp,denominator,probabilities,stages};
}

export function unshiftedRow(scores){
  const exp=scores.map(score=>fp(Math.exp(score)));
  const denominator=exp.reduce(add,0);
  return {exp,denominator,probabilities:exp.map(value=>fp(value/denominator))};
}
