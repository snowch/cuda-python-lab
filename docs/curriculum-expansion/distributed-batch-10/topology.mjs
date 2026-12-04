import {matchesNumericAnswer as match} from "./numeric-answer.mjs";
export const title="Trace a transfer through a topology";
export const prerequisite=["transfers","mastery-streams","distributed-partition"];
export const intro="A rank identifies a participant, not a physical link. A topology describes devices and links. PCIe may connect a GPU to a CPU/root complex; NVLink or a network can provide other paths on supported systems. Peer access requires device and platform capability and configuration; a collective library such as NCCL uses available transport, it is not the link itself.";
export const domain="Hypothetical directed routes only: direct A→B if peer is enabled; otherwise A→Host then Host→B if staging is allowed. Each hop has startup latency in microseconds and bandwidth in decimal GB/s (1 GB/s = 1000 B/µs). For a nonzero payload, time = startup + bytes/(1000 × GB/s). Staging is sequential, not pipelined; no overlap, full-duplex or aggregation assumed. Zero bytes means no transfer and zero startup in this model. The bottleneck is the slowest traversed link, not an end-to-end measured bandwidth.";
export const reference=["CUDA 12.6.3: peer-to-peer memory access","https://docs.nvidia.com/cuda/archive/12.6.3/cuda-c-programming-guide/index.html#peer-to-peer-memory-access"];
export function transfer({bytes,peer,staging,direct,up,down}){
 if(!Number.isSafeInteger(bytes)||bytes<0||bytes>1e8||typeof peer!=="boolean"||typeof staging!=="boolean"||![direct,up,down].every(l=>Array.isArray(l)&&l.length===2&&l.every(Number.isFinite)&&l[0]>=0&&l[0]<=1000&&l[1]>=0.1&&l[1]<=1000))throw RangeError("bounded directed links");
 const path=peer?[["A → B",direct]]:staging?[["A → Host",up],["Host → B",down]]:[];
 if(!bytes)return {reachable:true,hops:[],total:0,traffic:0,bottleneck:null};
 if(!path.length)return {reachable:false,hops:[],total:null,traffic:0,bottleneck:null};
 const hops=path.map(([name,[startup,bw]])=>({name,bytes,startup,serialization:bytes/(1000*bw),bw}));
 return {reachable:true,hops,total:hops.reduce((s,h)=>s+h.startup+h.serialization,0),traffic:bytes*hops.length,bottleneck:Math.min(...hops.map(h=>h.bw))};
}
const base={bytes:16000,direct:[2,16],up:[3,8],down:[4,4],peer:true,staging:true};
export const fixtures=[base,{...base,peer:false},{...base,peer:false,staging:false},{...base,bytes:0},{...base,bytes:8000,peer:false}];
function rows(f){const a=transfer(f);return [{"Selected route":a.hops.map(h=>h.name).join(" then ")||(!f.bytes?"No transfer":"Unreachable"),"Payload bytes":f.bytes},...a.hops.map(h=>({"Directed hop":h.name,"Bytes on this hop":h.bytes,"Startup µs":h.startup,"Serialization µs":h.serialization,"Bandwidth GB/s":h.bw})),{"Total time µs":a.total??"unreachable","Aggregate hop bytes":a.traffic,"Slowest link GB/s":a.bottleneck??"not applicable","Reachable":a.reachable?"yes":"no"}];}
export const scenarios=fixtures.map((f,i)=>({label:["Direct","Host staged","No path","Zero bytes","Independent"][i],question:f.bytes+" B; direct 2 µs / 16 GB/s, A→Host 3 µs / 8 GB/s, Host→B 4 µs / 4 GB/s; peer "+f.peer+", staging "+f.staging+". "+(i===4?"Enter total µs, aggregate hop bytes, bottleneck GB/s, comma separated.":"Predict route, cost and bytes on each link."),rows:()=>rows(f),...(i===4?{check:s=>match(s,[{kind:"decimal",expected:10},{kind:"integer",expected:16000},{kind:"decimal",expected:4}]),hint:"Two sequential startups (3+4); 8000/8000 and 8000/4000 µs. The same payload traverses two hops.",teachBack:"Would a faster first hop remove the slower second hop? What actual peer capability and timing would you measure?"}:{})}));
