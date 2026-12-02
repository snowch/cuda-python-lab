import {gemmOracle,result,pair,header,printResult,matrix,seq} from "./common.mjs";
export const title="Reuse one operand across two GEMM outputs";
export const prerequisite=["matmul","mma","cache-reuse","roofline","benchmark"];
export const explanation=`GEMM is general matrix multiplication. Compare two complete kernels doing the same A × B work: one thread per output column, then one thread per pair of adjacent columns. In the second kernel an A value is loaded once and used for both accumulators. If the last pair has only one column, guard the second B read and store. Each thread handles its own K loop, so this reuse-oriented kernel needs no shared memory or block barrier. No padding is needed for its scalar tail. A shared-memory tiled variant instead loads a rectangular tile cooperatively, writes zero for invalid input coordinates, and all threads reach both barriers before proceeding or writing valid outputs. Never put a block barrier inside an output bounds condition.

The model counts useful multiplication/addition as two operations per output per K and source-level input requests, ignoring output stores, transactions, cache, compiler reuse and padding. For M=2,K=3,N=3, the naive model requests 18 A and 18 B values; the paired model requests 12 A and 18 B values. Both count 36 useful FLOPs. Predict which count changes when N changes from 3 to 4. Run Naive and Paired on the same inputs; compare all output cells, shape and dtype. Guided: change only the mapping from one column to a guarded adjacent pair; use the paired source to check reasoning. The negative safely omits the second store, leaving a sentinel. Held out: implement the paired mapping on M=3,K=5,N=5. Explain why source-level requests cannot establish DRAM traffic or speedup. Optional native investigation compares naive/tiled/library with matching inputs and correctness, not browser time.`;
export function counts(m,k,n){if(![m,k,n].every(x=>Number.isInteger(x)&&x>=1&&x<=8))throw RangeError("bounded dimensions");return [{mapping:"One output per thread","Useful FLOPs":2*m*k*n,"A requests":m*k*n,"B requests":m*k*n},{mapping:"Adjacent pair per thread","Useful FLOPs":2*m*k*n,"A requests":m*k*Math.ceil(n/2),"B requests":m*k*n}];}
const make=(id,m,k,n,mode)=>({id,a:matrix(m,k,(i,j)=>(i+2*j)%5-2),b:matrix(k,n,(i,j)=>(2*i+j)%7-3),mode});
export const fixtures=[make("naive",2,3,3,"naive"),make("paired",2,3,3,"paired"),{...make("wrong-store",2,3,3,"paired"),counterexample:true},make("held-out",3,5,5,"paired")];
export const scenarios=[{label:"Odd columns",question:"M=2 K=3 N=3. Predict A requests for both mappings.",rows:()=>counts(2,3,3)},{label:"Even columns",question:"Change only N to 4. Predict A and B requests.",rows:()=>counts(2,3,4)},{label:"Held out",question:"M=3 K=5 N=5. Count useful FLOPs and A requests.",rows:()=>counts(3,5,5)}];
export function expected(f){const m=f.a.length,n=f.b[0].length,out=gemmOracle(f.a,f.b,matrix(m,n,()=>0)),o=result(out,[m,n]);return pair(o,f.counterexample?result(out.map(row=>row.map((x,j)=>j%2?-9999:x)),[m,n]):o);}
export function program(f){expected(f);const m=f.a.length,k=f.a[0].length,n=f.b[0].length,paired=f.mode==="paired",body=paired?`    t = cuda.grid(1)
    pairs = (n+1)//2
    if t < m*pairs:
        row = t//pairs
        col = 2*(t%pairs)
        left = 0.0
        right = 0.0
        for k in range(kdim):
            av = a[row,k]
            left += av*b[k,col]
            if col+1 < n:
                right += av*b[k,col+1]
        out[row,col] = left
${f.counterexample?"":"        if col+1 < n:\n            out[row,col+1] = right\n"}`:`    t = cuda.grid(1)
    if t < m*n:
        row = t//n
        col = t%n
        acc = 0.0
        for k in range(kdim):
            acc += a[row,k]*b[k,col]
        out[row,col] = acc
`;return header+`A = ${JSON.stringify(f.a)}
B = ${JSON.stringify(f.b)}
M = ${m}
K = ${k}
N = ${n}

@cuda.jit
def gemm(a,b,out,m,kdim,n):
    # LEARNER_BODY_BEGIN
${body}    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= K <= 8 and 1 <= N <= 8
a = cuda.to_device(np.array(A,dtype=np.float32))
b = cuda.to_device(np.array(B,dtype=np.float32))
out = cuda.to_device(np.full((M,N),-9999,dtype=np.float32))
gemm[(M*${paired?"((N+1)//2)":"N"}+7)//8,8](a,b,out,M,K,N)
`+printResult();}
