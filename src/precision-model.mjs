const bits=new DataView(new ArrayBuffer(4));

function adjacent(value,direction){
  bits.setFloat32(0,value);
  const word=bits.getUint32(0);
  if(value===0)bits.setUint32(0,direction>0?1:0x80000001);
  else bits.setUint32(0,word+(value>0?direction:-direction));
  return bits.getFloat32(0);
}

// For the bounded examples, exact is the unrounded sum of safe integer operands.
export function rounding(exact){
  const rounded=Math.fround(exact);
  if(!Number.isFinite(exact)||!Number.isFinite(rounded))return null;
  const lower=rounded<exact?rounded:adjacent(rounded,-1);
  const upper=rounded>exact?rounded:adjacent(rounded,1);
  if(!Number.isFinite(lower)||!Number.isFinite(upper))return null;
  const down=exact-lower,up=upper-exact;
  bits.setFloat32(0,rounded);
  return {exact,rounded,lower,upper,down,up,representable:exact===rounded,
    tie:exact!==rounded&&down===up,even:(bits.getUint32(0)&1)===0};
}

export function precisionTrace(a,b,c,kind='starter'){
  if(!['starter','regrouped'].includes(kind)||[a,b,c].some(v=>!Number.isSafeInteger(v)))return null;
  const inputs=[a,b,c].map(Math.fround);
  const [x,y,z]=kind==='starter'?inputs:[inputs[0],inputs[2],inputs[1]];
  const first=rounding(x+y),second=first&&rounding(first.rounded+z);
  const reference=a+b+c;
  if(!second||![first.exact,second.exact,reference].every(Number.isSafeInteger))return null;
  return {inputs,first,second,reference,output:second.rounded};
}

export function precisionError(value,reference){
  const absolute=Math.abs(value-reference);
  return {absolute,relative:reference===0?null:absolute/Math.abs(reference)};
}

export function precisionOutput(stdout,expectedLength){
  if(!stdout.startsWith('out = '))return null;
  try{
    const values=JSON.parse(stdout.slice(6));
    return Array.isArray(values)&&values.length===expectedLength&&values.every(Number.isFinite)?values:null;
  }catch{return null;}
}
