import {materializedAttention,checkMatrix,header,printResult,result,pair,seq,fp} from "./common.mjs";
export const title="Keep a stable attention numerator across tiles";
export const prerequisite=["softmax","mma","gemm","mixed-precision"];
export const explanation=`A query Q row scores each key K row by dot product times 1/sqrt(head width); the weighted average of value V rows is the output. Q and K share width d, while V can have a different width w. A causal query at position p may use keys at positions <= p. Masked keys contribute nothing. A query with no valid keys returns a zero vector and marker 0; other rows have marker 1. The marker is a teaching field, not part of standard attention output.

Stable softmax subtracts a common maximum before exponentiation. When a new tile has a larger maximum, the old sum and weighted numerator use the old scale. Multiply BOTH by exp(old max - new max) before adding new contributions. Divide numerator by sum only after all tiles. An empty tile leaves state unchanged; the first nonempty tile starts from zero, avoiding minus infinity minus minus infinity. Worked model: two tiles of scaled scores [0,1] and [3], values [2,4] and [8]. Predict whether the old sum shrinks when the maximum increases. Rows show prior/new maximum, factor, denominator and numerator. The supplied scalar browser code explicitly converts each shifted exponent argument to float32 (32-bit floating point) so the existing browser compiler can use its approximate single-precision exponential path instead of requiring NVIDIA libdevice. This is a browser compatibility choice; compare full results with the independent CPU reference at 2e-5 absolute and relative tolerance, not bitwise equality. The host packs Q, K and V into one padded two-dimensional input buffer to reduce launch arguments; Q starts at row 0, K at row M and V at row M+N. Positions remain a separate integer array. Padding is storage only: D and W still bound the reads. For these fixtures the score scale is exactly 1 or 1/2, supplied as an integer divisor. The scalar browser reference uses one key per update and one thread per query/output component; it is not a tiled GPU implementation or FlashAttention. Compare with independent materialized CPU softmax, full output and marker. Guided: remove the old numerator rescaling (keep denominator correct) in the supplied recurrence and compare; the small finite wrong variant is safe but wrong. The held-out calculated model is a separate single-component masked-tile exercise, not the held-out three-query Q/K/V program. Held out: implement the recurrence for a new query/key width, a partial final tile and an all-masked row. Explain why a high score is harmless after shifting and why equal totals alone do not verify attention. No fused kernel, traffic, physical performance or actual Tensor Core claim.`;
export function onlineRows(scores,values,valid,tile=2,wrong=false){
 if(!Number.isInteger(tile)||tile<1||tile>4||scores.length<1||scores.length>8||scores.length!==values.length||scores.length!==valid.length||scores.some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)||values.some(x=>!Number.isFinite(x)||Math.abs(x)>1024))throw RangeError("bounded scores");
 let max=null,den=0,num=0,rows=[];
 for(let i=0;i<scores.length;i+=tile){
  const ids=seq(Math.min(tile,scores.length-i)).map(j=>i+j).filter(j=>valid[j]);
  const old=max;
  if(!ids.length){rows.push({"Tile keys":seq(Math.min(tile,scores.length-i)).map(j=>i+j),"Prior max":old,"New max":max,"Rescale":1,"Sum":den,"Numerator":num,"Output":den?num/den:0,"Valid":den>0});continue;}
  max=Math.max(...ids.map(j=>scores[j]),...(old===null?[]:[old]));
  const factor=old===null?0:Math.exp(old-max);
  den=den*factor;num=num*(wrong?1:factor);
  for(const j of ids){const weight=Math.exp(scores[j]-max);den+=weight;num+=weight*values[j];}
  rows.push({"Tile keys":ids,"Prior max":old,"New max":max,"Rescale":factor,"Sum":den,"Numerator":num,"Output":num/den,"Valid":true});
 }
 return rows;
}
const base={q:[[1],[1]],k:[[0],[1],[3]],v:[[2,1],[4,-2],[8,5]],pos:[2,-1],scale:1};
const held={id:"held-out",q:[[2,2,2,2],[-2,-2,-2,-2],[0,0,0,0]],k:[[1,0,0,0],[-1,0,0,0],[2,0,0,0]],v:[[1,2,3],[-2,4,0],[7,0,-1]],pos:[2,1,-1],scale:0.5};
export const fixtures=[{id:"worked",...base},{id:"wrong-rescale",...base,counterexample:true},{id:"extreme",q:[[1000],[1]],k:[[-1],[1],[0]],v:[[2,1],[7,-2],[4,0]],pos:[2,-1],scale:1},held];
export const scenarios=[{label:"Maximum rises",question:"Scores 0,1 then 3. Predict whether the old sum shrinks.",rows:()=>onlineRows([0,1,3],[2,4,8],[1,1,1])},{label:"Missing numerator rescale",question:"Same inputs; omit only numerator rescale. Predict whether the final average is too high.",rows:()=>onlineRows([0,1,3],[2,4,8],[1,1,1],2,true)},{label:"Held out",question:"Separate conceptual exercise, not the held-out CUDA program: first tile entirely masked. Only key 2 is valid, value 7. What is the final output?",rows:()=>onlineRows([1000,-1000,2],[1,4,7],[0,0,1])}];
export function expected(f){
 const w=f.v[0].length,ref=materializedAttention(f.q,f.k,f.v,f.scale,(i,j)=>j<=f.pos[i]);
 if(f.pos.length!==f.q.length||f.pos.some(x=>!Number.isInteger(x)||x< -1||x>=f.k.length))throw RangeError("causal positions");
 const oracle=result(ref.map(x=>[...x.out,x.valid]),[f.q.length,w+1]);
 if(!f.counterexample)return pair(oracle);
 const wrong=f.q.map((row,i)=>seq(w).map(l=>{
  const scores=f.k.map(key=>f.scale*row.reduce((s,x,k)=>s+x*key[k],0)),rows=onlineRows(scores,f.v.map(v=>v[l]),scores.map((_,j)=>j<=f.pos[i]),1,true);
  return fp(rows.at(-1).Output);
 }).concat(ref[i].valid));return pair(oracle,result(wrong,oracle.shape));
}
export function program(f){expected(f);if(![1,0.5].includes(f.scale))throw RangeError("supported scale");const m=f.q.length,n=f.k.length,d=f.q[0].length,w=f.v[0].length;return header+`from numba_cuda_mlir.types import float32

Q = ${JSON.stringify(f.q)}
K = ${JSON.stringify(f.k)}
V = ${JSON.stringify(f.v)}
POS = ${JSON.stringify(f.pos)}
M = ${m}
N = ${n}
D = ${d}
W = ${w}
SCALE_DIVISOR = ${1/f.scale}

@cuda.jit
def online(data,pos,out,m,n,d,w,scale_divisor):
    # LEARNER_BODY_BEGIN
    t = cuda.grid(1)
    if t < m*(w+1):
        row = t//(w+1)
        col = t%(w+1)
        maximum = 0.0
        denom = 0.0
        numer = 0.0
        for j in range(n):
            if j <= pos[row]:
                score = 0.0
                for z in range(d):
                    score += data[row,z]*data[m+j,z]
                score /= scale_divisor
                newmax = score
                if denom > 0.0 and maximum > score:
                    newmax = maximum
                factor = 0.0
                if denom > 0.0:
                    factor = math.exp(float32(maximum-newmax))
                weight = math.exp(float32(score-newmax))
                denom = denom*factor+weight
                if col < w:
                    numer = numer*${f.counterexample?"1.0":"factor"}+weight*data[m+n+j,col]
                maximum = newmax
        if denom > 0.0:
            if col < w:
                out[row,col] = numer/denom
            else:
                out[row,col] = 1.0
        else:
            out[row,col] = 0.0
    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= N <= 8 and 1 <= D <= 8 and 1 <= W <= 8
packed = np.zeros((M+2*N,max(D,W)),dtype=np.float32)
packed[:M,:D] = Q
packed[M:M+N,:D] = K
packed[M+N:,:W] = V
data = cuda.to_device(packed)
pos = cuda.to_device(np.array(POS,dtype=np.int32))
out = cuda.to_device(np.full((M,W+1),-9999,dtype=np.float32))
online[(M*(W+1)+7)//8,8](data,pos,out,M,N,D,W,SCALE_DIVISOR)
`+printResult();}
