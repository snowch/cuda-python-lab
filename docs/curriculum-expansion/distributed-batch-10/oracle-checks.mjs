export function oracle(P,T,C,S){
 const records=[];const eq=(a,b)=>typeof a==="number"&&typeof b==="number"?Number.isFinite(a)&&Math.abs(a-b)<=1e-12:Array.isArray(a)&&Array.isArray(b)?a.length===b.length&&a.every((x,i)=>eq(x,b[i])):a===b;
 const check=(name,actual,expected)=>records.push({name,actual,expected,pass:eq(actual,expected)});
 const reject=(name,fn)=>{let actual=false;try{fn()}catch(e){actual=e instanceof RangeError}check(name,actual,true)};
 for(const n of [1,5,7])for(const k of [1,3,4])for(const p of [1,2,4])for(const mode of ["data","tensor"]){
  const m=2,a=P.partition({n,k,m,p,mode}),name=[n,k,p,mode].join("/");
  const expected=Array.from({length:n},(_,i)=>Array.from({length:m},(_,h)=>k*(i+1)*(h+1)+(i+h+2)*k*(k-1)/2+k*(k-1)*(2*k-1)/6));
  check("partition/output/"+name,a.output,expected);check("partition/coverage/"+name,a.ranks.flatMap(r=>r.ids),Array.from({length:mode==="data"?n:k},(_,i)=>i));
  check("partition/bytes/"+name,[a.ranks.reduce((s,r)=>s+r.input,0),a.ranks.reduce((s,r)=>s+r.weights,0),a.ranks.reduce((s,r)=>s+r.output,0)],[4*n*k,4*k*m*(mode==="data"?p:1),4*n*m*(mode==="tensor"?p:1)]);
 }
 reject("partition/zero",()=>P.partition({n:0,k:2,m:2,p:2,mode:"data"}));reject("partition/rank",()=>P.partition({n:2,k:2,m:2,p:3,mode:"tensor"}));
 for(const p of [1,2,4])for(const b of [1,3,8]){const a=P.pipeline(p,b);let input=Array.from({length:b},(_,i)=>[i,i+1]);for(let r=0;r<p;r++)input=input.map(x=>x.map(v=>v+r+1));check("pipeline/output/"+p+"/"+b,a.output,input);check("pipeline/counts/"+p+"/"+b,[a.slots.length,a.idle,a.transferBytes,a.slots.flat().filter(Boolean).length],[p+b-1,p*(p-1),(p-1)*b*8,p*b]);}
 reject("pipeline/zero",()=>P.pipeline(2,0));
 for(const [i,expected] of [[0,[true,3,16000,16]],[1,[true,13,32000,4]],[2,[false,null,0,null]],[3,[true,0,0,null]],[4,[true,10,16000,4]]]){const a=T.transfer(T.fixtures[i]);check("transfer/summary/"+i,[a.reachable,a.total,a.traffic,a.bottleneck],expected);check("transfer/hops/"+i,a.hops.map(h=>h.bytes),Array(a.hops.length).fill(T.fixtures[i].bytes));}
 for(const [name,change] of [["negative",{bytes:-1}],["fractional",{bytes:0.5}],["zero bandwidth",{direct:[2,0]}],["infinite",{up:[Infinity,8]}],["nonboolean",{peer:1}]])reject("transfer/"+name,()=>T.transfer({...T.fixtures[0],...change}));
 for(const p of [1,2,4])for(const n of [0,p,2*p,8*p]){
  const input=Array.from({length:p},(_,r)=>Array.from({length:n},(_,i)=>(r+1)*(i-3)-2*r));
  const a=C.ring(input),sum=Array.from({length:n},(_,i)=>input.reduce((s,row)=>s+row[i],0)),name=p+"/"+n;
  check("ring/output/"+name,a.output,Array.from({length:p},()=>sum));
  check("ring/traffic/"+name,[a.sent,a.received,a.aggregate],[8*(p-1)*n/p,8*(p-1)*n/p,8*(p-1)*n]);
  check("ring/steps/"+name,a.steps.length,2*(p-1));
  for(const [i,step] of a.steps.entries()){
   check("ring/membership/"+name+"/"+i,[step.messages.map(m=>m.from).sort(),step.messages.map(m=>m.to).sort()],[Array.from({length:p},(_,j)=>j),Array.from({length:p},(_,j)=>j)]);
   for(const m of step.messages){check("ring/send/"+name+"/"+i+"/"+m.from,m.values,step.before[m.from][m.chunk]);check("ring/receive/"+name+"/"+i+"/"+m.to,step.after[m.to][m.chunk],step.phase==="all-gather"?m.values:m.values.map((x,j)=>x+step.before[m.to][m.chunk][j]));}
  }
 }
 for(const [kind,expected] of [["broadcast",[[1,2],[1,2]]],["all-gather",[[1,2,10,20],[1,2,10,20]]],["reduce-scatter",[[11],[22]]],["all-reduce",[[11,22],[11,22]]]])check("collective/"+kind,C.collective(kind,[[1,2],[10,20]]),expected);
 check("collective/nonzero root",C.collective("broadcast",[[1,2],[10,20]],1),[[10,20],[10,20]]);
 for(const [name,input] of [["null",null],["empty ranks",[]],["uneven",[[1,2,3],[4,5,6]]],["mismatch",[[1,2],[3]]],["noninteger",[[1.5]]],["too many",[[1],[2],[3]]]])reject("ring/"+name,()=>C.ring(input));
 reject("collective/root",()=>C.collective("broadcast",[[1]],1));reject("collective/kind",()=>C.collective("unknown",[[1]]));
 for(const [i,expected] of [[0,[18,18,48,true,true]],[1,[14,18,32,true,true]],[2,[22,66,48,true,false]],[3,[18,20,28,false,false]],[4,[17,16,32,true,false]]]){
  const a=S.scale(S.fixtures[i]);check("scale/summary/"+i,[a.total,a.baseline,Math.max(...a.memory),a.fits,a.baselineFits],expected);
  check("scale/ratios/"+i,[a.speedup,a.efficiency,a.throughput],[expected[1]/expected[0],expected[1]/expected[0]/S.fixtures[i].p,S.fixtures[i].work/expected[0]]);
 }
 for(const [name,change] of [["zero work",{work:0}],["zero bandwidth",{bw:0}],["fractional work",{work:2.5}],["negative budget",{budget:-1}],["single rank traffic",{rounds:1}],["nan",{unit:NaN}]])reject("scale/"+name,()=>S.scale({...S.fixtures[0],...change}));
 const designs=S.arrangements(64,32,4,50);check("arrangements/capacity",designs.map(x=>x.perRank),[72,48,48]);check("arrangements/traffic",designs.map(x=>x.communication),[0,192,96]);check("arrangements/fit",designs.map(x=>x.fits),[false,true,true]);reject("arrangements/uneven",()=>S.arrangements(63,32,4,50));
 for(const [chapter,good,equiv,bad] of [[P,"2,2,2,1,84,1","2.0,2e0,2,1,84,1","2,2,1,1,84,1"],[T,"10,16000,4","10.0,1.6e4,4","10,8000,4"],[C,"13,28,41,56,24,96","13,28,41,56,2.4e1,96","13,28,41,55,24,96"],[S,"17,32,yes","17.0,32,YES","17,32,no"]]){
  const s=chapter.scenarios.find(s=>s.check);
  for(const [label,value,expected] of [["good",good,true],["equiv",equiv,true],["wrong",bad,false],["blank","",false],["extra",good+",0",false],["nonfinite","Infinity",false],["hex","0x10",false]])check("assessment/"+chapter.title+"/"+label,s.check(value),expected);
 }
 const fault=P.scenarios.find(s=>s.label==="Independent · audit ownership");
 const a=P.auditOwnership(7,[[0,1],[2,3],[3,5],[6]]);
 check("ownership/counts",a.counts,[2,2,2,1]);check("ownership/duplicates",a.duplicates,[3]);check("ownership/missing",a.missing,[4]);
 const fixed=P.auditOwnership(7,[[0,1],[2,3],[4,5],[6]]);
 check("ownership/repair",[fixed.duplicates,fixed.missing],[[],[]]);
 reject("ownership/invalid id",()=>P.auditOwnership(7,[[0,7],[1,2]]));
 for(const [name,value,expected] of [["correct","3,4,2,4,1",true],["equivalent","3.0,4e0,2,4,1",true],["swapped","4,3,2,3,1",false],["incorrect rank","3,4,1,4,1",false],["sum","3,4,2,4,2",false],["blank","",false],["nonfinite","3,4,2,Infinity,1",false],["extra","3,4,2,4,1,0",false]])check("ownership/assessment/"+name,fault.check(value),expected);
 return records;
}
