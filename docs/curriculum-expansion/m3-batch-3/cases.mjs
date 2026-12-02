// Independent CPU value oracle; no imitation of the CUDA scheduler.
export const poison = -9999;
export const cases = [
  {id:"worked-32", n:70, width:32},
  {id:"compare-64", n:70, width:64},
  {id:"held-out-129", n:129, width:32},
  {id:"omit-final-block", n:70, width:32, negative:true}
];
function check(c) {
  if (!Number.isInteger(c.n) || c.n < 1 || c.n > 160 || ![32,64].includes(c.width)) throw Error("Invalid map domain");
  if (c.negative && c.n <= c.width) throw Error("Omission requires two or more blocks");
}
export function launch(c) {
  check(c);
  return {grid:[Math.ceil(c.n/c.width)-(c.negative?1:0),1,1],block:[c.width,1,1]};
}
export function expected(c) {
  check(c);
  // Repeat an independently listed input/output cycle, not the kernel index formula.
  const cycle=[-17,-14,-11,-8,-5,-2,1,4,7,10,13];
  const out=Array.from({length:c.n},(_,i)=>cycle[i%cycle.length]);
  const oracle={out,shape:[c.n],dtype:"int32"};
  const actual=out.slice();
  if(c.negative) actual.fill(poison,launch(c).grid[0]*c.width);
  return {oracle,observed:{...oracle,out:actual}};
}
export function program(s,c) {
  check(c);
  for(const [name,value] of [["N",c.n],["WIDTH",c.width],["OMIT_LAST_BLOCK",c.negative?"True":"False"]]) {
    const re=new RegExp("^"+name+" = .*$","gm");
    if([...s.matchAll(re)].length!==1) throw Error("Missing or ambiguous anchor "+name);
    s=s.replace(re,name+" = "+value);
  }
  return s;
}
export function firstMismatch(oracle,actual) {
  if(actual?.dtype!==oracle.dtype) return "dtype: expected "+oracle.dtype+", got "+actual?.dtype;
  if(JSON.stringify(actual.shape)!==JSON.stringify(oracle.shape)) return "shape: expected "+JSON.stringify(oracle.shape);
  if(!Array.isArray(actual.out)||actual.out.length!==oracle.out.length) return "output length: expected "+oracle.out.length;
  for(let i=0;i<oracle.out.length;i++) if(actual.out[i]!==oracle.out[i]) return "index "+i+": expected "+oracle.out[i]+", got "+actual.out[i]+(actual.out[i]===poison?" (unwritten sentinel)":"");
  return null;
}
