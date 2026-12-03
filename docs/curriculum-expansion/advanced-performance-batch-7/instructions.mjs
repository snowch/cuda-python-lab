export const title="Follow instruction dependencies and issue limits";
export const prerequisite=["mastery-warp-eligibility","mastery-registers"];
export const intro="An instruction can issue when its operands are ready and an issue slot of its resource type is free. Latency is the time until its result is ready; throughput is completed work per interval. Resident warps may supply other ready instructions, but occupancy alone does not remove a dependency. ALU means arithmetic and logic unit; MEM names a separate memory-issue resource. In this example the slots are hypothetical, not real hardware resources. This single hypothetical scheduler is not an NVIDIA cycle model.";
export const domain="At most 12 instructions, integer latency 1–8 ticks, named resources with 1–4 slots per tick, and a total issue limit of 1–4. A result issued at t is available at t + latency, including at that exact tick. Ready ties use listed order. Resources are pipelined: an issue slot is occupied only for the issue tick. Finish tick is the exclusive endpoint, not one more issue tick.";
export function schedule(nodes,slots={ALU:1},limit=1){
 if(!Array.isArray(nodes)||!nodes.length||nodes.length>12||!Number.isInteger(limit)||limit<1||limit>4||Object.values(slots).some(n=>!Number.isInteger(n)||n<1||n>4))throw RangeError("bounded issue domain");
 const ids=new Set(nodes.map(n=>n.id));
 if(ids.size!==nodes.length||nodes.some(n=>typeof n.id!=="string"||!n.id||!Object.hasOwn(slots,n.resource)||!Number.isInteger(n.latency)||n.latency<1||n.latency>8||!Array.isArray(n.deps)||n.deps.some(d=>!ids.has(d)||d===n.id)))throw RangeError("invalid instruction");
 const finish=new Map(),rows=[];
 for(let t=0;t<=96;t++){
  if(finish.size===nodes.length&&[...finish.values()].every(end=>end<=t)){
   rows.push({Tick:t,Ready:"None",Issued:"None",Waiting:"None",Completed:nodes.map(n=>n.id).join(", "), "Finish tick":t});return rows;
  }
  const pending=nodes.filter(n=>!finish.has(n.id));
  const ready=pending.filter(n=>n.deps.every(d=>finish.has(d)&&finish.get(d)<=t));
  const issued=[],counts=Object.create(null);
  for(const n of ready){if(issued.length>=limit||(counts[n.resource]??0)>=slots[n.resource])continue;issued.push(n.id);counts[n.resource]=(counts[n.resource]??0)+1;finish.set(n.id,t+n.latency);}
  if(!issued.length&&pending.length&&!([...finish.values()].some(end=>end>t)))throw RangeError("cyclic dependency");
  rows.push({Tick:t,Ready:ready.map(n=>n.id).join(", ")||"None",Issued:issued.join(", ")||"None",Waiting:pending.filter(n=>!issued.includes(n.id)).map(n=>n.id+(ready.includes(n)?" (issue limit)":" (operand)")).join(", ")||"None",Completed:nodes.filter(n=>finish.has(n.id)&&finish.get(n.id)<=t).map(n=>n.id).join(", ")||"None"});
 }
 throw RangeError("schedule exceeds bound");
}
const alu=(id,deps=[],latency=3)=>({id,deps,latency,resource:"ALU"});
export const serial=[alu("A"),alu("B",["A"]),alu("C",["B"]),alu("D",["C"])];
export const balanced=[alu("A"),alu("B"),alu("C",["A","B"]),alu("D",["C"])];
export const held=[alu("A",[],2),alu("B",[],2),{id:"C",deps:[],latency:3,resource:"MEM"},alu("D",["A","C"],1),alu("E",["B"],2)];
const workedRows=nodes=>schedule(nodes).map(row=>({...row,"Arithmetic":nodes===serial?"A=1+2; B=A+3; C=B+4; D=C+5":"A=1+2; B=3+4; C=A+B; D=C+5","CPU sum":15}));
export const scenarios=[
 {label:"Serial chain",question:"Four additions: each depends on the previous one. One ALU issue slot, latency 3. Predict the finish tick, then reveal the trace.",rows:()=>workedRows(serial)},
 {label:"Independent operands",question:"Same five integers and four additions, but A and B are independent. Predict which can issue at tick 1. Why is the result unchanged?",rows:()=>workedRows(balanced)},
 {label:"Held out",question:"Two issue slots total, ALU 1 and MEM 1. Listed priority A,B,C,D,E. A and B: ALU latency 2, no dependencies; C: MEM latency 3, no dependencies; D: ALU latency 1, waits for A,C; E: ALU latency 2, waits for B. At tick 3 which ready instruction issues first, and what is the exclusive finish tick? Select the instruction, then enter the finish tick.",choices:["A","B","C","D","E"],answerLabel:"Exclusive finish tick",check:s=>/^d\s*,\s*6$/i.test(s.trim()),hint:"Compute completion ticks first; at tick 3 both D and E have ready operands, but only one ALU slot.",rows:()=>schedule(held,{ALU:1,MEM:1},2),teachBack:"Explain why a second total slot cannot issue E alongside D."}
];
export const fixtures=[{id:"worked",values:[1,2,3,4,5]},{id:"safe-negative",values:[1,2,3,4,5],wrong:true},{id:"held-out",values:[5,-1,3,2,4]}];
export function expected(f){
 if(!Array.isArray(f.values)||f.values.length!==5||f.values.some(x=>!Number.isInteger(x)||Math.abs(x)>100))throw RangeError("five bounded integers");
 const sum=f.values.reduce((a,b)=>a+b,0),oracle={out:[sum,sum],shape:[2],dtype:"int32"};
 return {oracle,observed:f.wrong?{...oracle,out:[sum,sum-f.values[4]]}:oracle};
}
export function program(f,blank=false){expected(f);return `import numpy as np
from numba_cuda_mlir import cuda

@cuda.jit
def sums(values, out):
    # LEARNER_BODY_BEGIN
${blank?"    pass":`    if cuda.grid(1) == 0:
        a = values[0] + values[1]
        b = a + values[2]
        c = b + values[3]
        out[0] = c + values[4]
        p = values[0] + values[1]
        q = values[2] + values[3]
        r = p + q
        out[1] = ${f.wrong?"r":"r + values[4]"}`}
    # LEARNER_BODY_END

values = cuda.to_device(np.array(${JSON.stringify(f.values)}, dtype=np.int32))
out = cuda.to_device(np.full(2, -9999, dtype=np.int32))
sums[1, 1](values, out)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`;}
