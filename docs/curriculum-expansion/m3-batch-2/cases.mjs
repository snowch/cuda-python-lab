// Independent CPU oracles: coordinate-order enumeration and grouping by bin,
// not a GPU-thread simulator or a copy of either kernel's indexing expression.
export const poison = -9999;
const validInt = v => Number.isInteger(v) && Math.abs(v) <= 100;
function check(c) {
  if (!Array.isArray(c.input) || !c.input.length || c.input.length > 128 || !c.input.every(validInt)) throw Error("Invalid signed input");
  if (c.lab === "volume") {
    if (!Array.isArray(c.shape) || c.shape.length !== 3 || !c.shape.every(v => Number.isInteger(v) && v >= 1 && v <= 8) || c.shape.reduce((a,b)=>a*b,1) !== c.input.length) throw Error("Invalid volume shape");
  } else if (c.lab === "scatter") {
    if (!Number.isInteger(c.bins) || c.bins < 1 || c.bins > 16 || !Array.isArray(c.dest) || c.dest.length !== c.input.length || !c.dest.every(d => Number.isInteger(d) && d >= 0 && d < c.bins)) throw Error("Invalid scatter domain");
  } else throw Error("Unknown lab");
}
export function reference(c) {
  check(c);
  const out=[];
  if (c.lab === "volume") {
    const [depth,height,width]=c.shape;
    let cursor=0;
    for(let z=0;z<depth;z++) for(let y=0;y<height;y++) for(let x=0;x<width;x++) out.push(c.input[cursor++]+100*z+10*y+x);
    return {out,shape:[out.length],dtype:"int32",logical_shape:c.shape};
  }
  for(let d=0;d<c.bins;d++) out.push(c.input.filter((_,i)=>c.dest[i]===d).reduce((a,b)=>a+b,0));
  return {out,shape:[out.length],dtype:"int32"};
}
const vol={lab:"volume",shape:[3,2,5],input:Array.from({length:30},(_,i)=>i)};
const scat={lab:"scatter",input:[5,-2,4,7,-3],dest:[1,1,3,1,3],bins:5};
export const cases=[
  {...vol,id:"worked"},
  {...vol,id:"skip-last-slice",edit:["z < depth:","z < depth - 1:"],negative:true},
  {lab:"volume",id:"held-out-noncubic",shape:[2,3,2],input:[-5,1,0,4,9,-3,7,0,2,1,-8,3]},
  {lab:"volume",id:"held-out-single-depth",shape:[1,3,1],input:[4,-1,8]},
  {...scat,id:"worked"},
  {...scat,id:"skip-one-contribution",edit:["if i < n:","if i < n and i != 1:"],negative:true},
  {lab:"scatter",id:"held-out-mixed",input:[-5,2,6,-1,7,-8],dest:[0,2,0,2,0,4],bins:6},
  {lab:"scatter",id:"held-out-distinct",input:[-3,5,2],dest:[3,0,2],bins:4}
];
function replaceOnce(s,from,to){
  const p=s.indexOf(from);
  if(p<0 || s.indexOf(from,p+from.length)>=0) throw Error("Missing or ambiguous anchor: "+from);
  return s.slice(0,p)+to+s.slice(p+from.length);
}
export function program(s,c){
  check(c);
  const set=(name,value)=>{const line=s.match(new RegExp("^"+name+" = .*$","m"))?.[0];if(!line)throw Error("Missing "+name);s=replaceOnce(s,line,name+" = "+JSON.stringify(value));};
  set("INPUT",c.input);
  if(c.lab==="volume")set("SHAPE",c.shape);
  else {set("DEST",c.dest);set("BINS",c.bins);}
  if(c.edit)s=replaceOnce(s,...c.edit);
  return s;
}
export function expected(c){
  const oracle=reference(c);
  let out=oracle.out.slice();
  if(c.id==="skip-last-slice")out.fill(poison,out.length-c.shape[1]*c.shape[2]);
  if(c.id==="skip-one-contribution")out[c.dest[1]]-=c.input[1];
  return {oracle,observed:{...oracle,out}};
}
export function launch(c){
  check(c);
  if(c.lab==="volume"){
    const [d,h,w]=c.shape;
    return {grid:[w,h,d].map(x=>Math.ceil(x/2)),block:[2,2,2]};
  }
  return {grid:[Math.ceil(c.input.length/2),1,1],block:[2,1,1]};
}
