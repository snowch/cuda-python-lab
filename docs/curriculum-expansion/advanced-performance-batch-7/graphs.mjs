export const title="Separate graph submission cost from device work";
export const prerequisite=["mastery-streams","mastery-benchmark","mastery-buffer-lifetimes"];
export const intro="A graph records operations and dependencies. Instantiation prepares an executable graph; replay submits it again. A directed acyclic graph (DAG) has directed dependency edges and no cycles. Graph replay can reduce repeated host submission effort without removing device arithmetic or copies.";
export const domain="1–8 nodes, at most 100 repeats, nonnegative integer hypothetical host cost units up to 100 per setup/submission. Individual cost N × nodes × per-node cost; graph cost setup + N × replay cost. Both execute N × nodes device operations with equal dependencies. A strict win needs N × (individual per-repeat minus replay) > setup. No hardware timings, no actual graph API in this browser.";
export function compare({nodes,repeats,setup,submit,replay}){
 if(!Array.isArray(nodes)||!nodes.length||nodes.length>8||!Number.isInteger(repeats)||repeats<1||repeats>100||[setup,submit,replay].some(x=>!Number.isInteger(x)||x<0||x>100))throw RangeError("bounded graph domain");
 const map=new Map(nodes.map(n=>[n.id,n]));
 if(map.size!==nodes.length||nodes.some(n=>!Array.isArray(n.deps)||n.deps.some(d=>!map.has(d))))throw RangeError("unknown dependency");
 const done=new Set(),order=[];
 while(done.size<nodes.length){const n=nodes.find(n=>!done.has(n.id)&&n.deps.every(d=>done.has(d)));if(!n)throw RangeError("cyclic graph");done.add(n.id);order.push(n.id);}
 const per=nodes.length*submit,delta=per-replay,individual=repeats*per,graph=setup+repeats*replay;
 const breakEven=delta>0?Math.floor(setup/delta)+1:null;
 return {order,individual,graph,breakEven,operations:repeats*nodes.length,individualSubmissions:repeats*nodes.length,graphReplaySubmissions:repeats,decision:graph<individual?"Graph":graph===individual?"Tie":"Individual"};
}
export const dag=[{id:"Copy in",deps:[]},{id:"Kernel",deps:["Copy in"]},{id:"Copy out",deps:["Kernel"]}];
export const base={nodes:dag,repeats:4,setup:12,submit:2,replay:2};
function rows(f){const x=compare(f);return [
 {"One repetition order":x.order.join(" → "),"Device operations (both)":x.operations,"Setup cost units":f.setup},
 {"Individual submissions":x.individualSubmissions,"Graph replay submissions (setup excluded)":x.graphReplaySubmissions,"Individual cost units":x.individual,"Graph cost units":x.graph},
 {"First strict win repetition":x.breakEven??"Never","Decision at selected repeats":x.decision,"Arithmetic and copies":"Unchanged"}
 ];}
export const scenarios=[
 {label:"Four repeats",question:"Copy in → kernel → copy out. Each individual submission costs 2 hypothetical units, graph setup costs 12, replay costs 2. Predict the first repetition count at which the graph is strictly cheaper. Which is cheaper at four repetitions?",rows:()=>rows(base)},
 {label:"Three repeats",question:"Same DAG and costs, only 3 repetitions. Is the graph cheaper or tied?",rows:()=>rows({...base,repeats:3})},
 {label:"Higher setup",question:"At four repeats, increase setup from 12 to 20. Predict whether the decision changes.",rows:()=>rows({...base,setup:20})},
 {label:"No break-even",question:"Replay costs 6, equal to three individual submissions. Setup still costs 12. Can more repetitions recover setup?",rows:()=>rows({...base,replay:6,repeats:100})},
 {label:"Invalid dependency",question:"Copy in now waits for copy out, which indirectly waits for copy in. Is any schedule possible?",rows:()=>{try{compare({...base,nodes:[{id:"Copy in",deps:["Copy out"]},...dag.slice(1)]});}catch(e){return [{Status:"Rejected",Reason:e.message}];}throw Error("cycle incorrectly accepted");}},
 {label:"Held out",question:"New DAG: H→A, H→B, A and B→C. Individual submission costs 3 units, setup 30, replay 4. At 3 repeats, which is cheaper (individual, graph, tie)? Give first strict graph-win repeat count as second answer.",check:s=>/^individual\s*,\s*4$/i.test(s.trim()),hint:"There are four nodes: individual per-repeat is 12, replay is 4. Divide setup by the difference and require a strict win.",rows:()=>rows({nodes:[{id:"H",deps:[]},{id:"A",deps:["H"]},{id:"B",deps:["H"]},{id:"C",deps:["A","B"]}],repeats:3,setup:30,submit:3,replay:4}),teachBack:"Explain why graph setup is separate from replay submissions and why a cheaper submission model is not proof of device speedup."}
];
export const reference="CUDA C++ Programming Guide 12.8.1, CUDA Graphs: https://docs.nvidia.com/cuda/archive/12.8.1/cuda-c-programming-guide/index.html#cuda-graphs";
export const capability="calculated-only; stream capture restrictions and graph update compatibility depend on API/version, validate capture/instantiate/update results and rebuild when update fails; no native or browser graph execution";
