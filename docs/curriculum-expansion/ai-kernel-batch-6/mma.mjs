import {gemmOracle,checkMatrix,result,pair,header,printResult,matrix,seq} from "./common.mjs";
export const title="How does a matrix tile accumulate?";
export const prerequisite=["matmul","mixed-precision","primitives"];
export const explanation=`MMA means matrix multiply-accumulate: D = A × B + C. If A has M rows and K columns and B has K rows and N columns, C and D both have M rows and N columns. Each D[i,j] starts with C[i,j] and receives A[i,k] × B[k,j] for every k. A tile is a small rectangular piece of a matrix. The model accumulates an entire 2 × 2 tile one k at a time; each step highlights the selected A column and B row, the prior accumulator and the corresponding updated cells. A real cooperative matrix instruction may distribute operand fragments across a group of lanes; all required participants must obey its API contract. This abstract tile does not specify lane or fragment layout. Input storage and accumulator precision can differ; float32 arrays do not establish intermediate instruction precision.

Predict the upper-left accumulator after the first k update in Worked. Step the tile, then run the full supplied scalar CUDA kernel: one thread per output, ordinary multiply and add, nonzero C. The host copies C into the output buffer first; each thread reads its own starting cell and overwrites that same cell with D. C on the host remains unchanged. An untouched cell retains its original C value, not a sentinel. Compare the complete output with the tile result. Guided: change only C[0][0] from 5 to 8 in the host input and predict the resulting change. Run and compare. The negative uses zero instead of C; it is valid execution but wrong for this objective. Held out: write the body for the new non-square operands with the unchanged host. Explain how K contributes to each cell, why participation matters for a real cooperative instruction, and why this reference does not demonstrate Tensor Core execution. Inspect actual PTX if available, not a timing or Tensor Core claim.`;
export function tileRows(a,b,c){
 const m=a.length,k=a[0].length,n=b[0].length;
 checkMatrix(a,m,k);checkMatrix(b,k,n);checkMatrix(c,m,n);
 let acc=c.map(row=>[...row]);return seq(k).map(l=>{
  const before=acc.map(row=>[...row]);acc=matrix(m,n,(i,j)=>before[i][j]+a[i][l]*b[l][j]);
  return {tile:{a,b,k:l,before,after:acc}, "k":l,"A column":a.map(row=>row[l]),"B row":b[l],"Prior accumulator":before.map(row=>row.join(" ")).join(" / "),"Updated accumulator":acc.map(row=>row.join(" ")).join(" / ")};
 });
}
const a=[[1,2,3],[-1,0,2]],b=[[2,1],[0,3],[4,-2]],c=[[5,1],[2,-3]];
const held={id:"held-out",a:[[2,-1],[3,2],[0,4]],b:[[1,2,-1],[3,0,2]],c:[[1,0,2],[-1,3,0],[4,0,1]]};
export const fixtures=[{id:"worked",a,b,c},{id:"guided",a,b,c:[[8,1],[2,-3]]},{id:"wrong-c",a,b,c,counterexample:true},held];
export const scenarios=[{label:"Worked tile",question:"Predict D[0,0] after k=0. Start at C[0,0]=5.",rows:()=>tileRows(a,b,c)},{label:"Change C",question:"Only C[0,0] changes to 8. Which final cell changes?",rows:()=>tileRows(a,b,fixtures[1].c)},{label:"Held out",question:"New 3 × 3 output. Predict D[2,1].",rows:()=>tileRows(held.a,held.b,held.c)}];
export function expected(f){const m=f.a.length,n=f.b[0].length,o=result(gemmOracle(f.a,f.b,f.c),[m,n]);return pair(o,f.counterexample?result(gemmOracle(f.a,f.b,matrix(m,n,()=>0)),[m,n]):o);}
export function program(f){expected(f);const m=f.a.length,k=f.a[0].length,n=f.b[0].length;return header+`A = ${JSON.stringify(f.a)}
B = ${JSON.stringify(f.b)}
C = ${JSON.stringify(f.c)}
M = ${m}
K = ${k}
N = ${n}

@cuda.jit
def mma_scalar(a, b, out, m, kdim, n):
    # LEARNER_BODY_BEGIN
    i = cuda.grid(1)
    if i < m * n:
        row = i // n
        col = i % n
        acc = ${f.counterexample?"0.0":"out[row, col]"}
        for k in range(kdim):
            acc += a[row, k] * b[k, col]
        out[row, col] = acc
    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= K <= 8 and 1 <= N <= 8
a = cuda.to_device(np.array(A, dtype=np.float32))
b = cuda.to_device(np.array(B, dtype=np.float32))
out = cuda.to_device(np.array(C, dtype=np.float32))
mma_scalar[(M*N+7)//8, 8](a, b, out, M, K, N)
`+printResult();}
