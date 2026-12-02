// Shared staging helpers. No alternative executor: these generate source and CPU references.
export const seq=n=>Array.from({length:n},(_,i)=>i);
export const fp=x=>Math.fround(x);
export const matrix=(m,n,fn)=>seq(m).map(i=>seq(n).map(j=>fn(i,j)));
export function checkMatrix(a,m,n){
 if(!Number.isInteger(m)||!Number.isInteger(n)||m<1||n<1||m>8||n>8||!Array.isArray(a)||a.length!==m||a.some(row=>!Array.isArray(row)||row.length!==n||row.some(x=>!Number.isFinite(x)||Math.abs(x)>1024)))throw RangeError("bounded finite matrix");
}
export const result=(out,shape,dtype="float32")=>({out,shape,dtype});
export const pair=(oracle,observed=oracle)=>({oracle,observed});
export function gemmOracle(a,b,c){
 const m=a.length,k=a[0].length,n=b[0].length;
 checkMatrix(a,m,k);checkMatrix(b,k,n);checkMatrix(c,m,n);
 return matrix(m,n,(i,j)=>fp(c[i][j]+a[i].map((x,l)=>x*b[l][j]).reduce((s,v)=>s+v,0)));
}
export function close(a,b,atol=2e-5,rtol=2e-5){
 if(typeof a==="number"&&typeof b==="number")return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=atol+rtol*Math.abs(b);
 if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((x,i)=>close(x,b[i],atol,rtol));
 if(a&&b&&typeof a==="object"&&typeof b==="object")return Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>Object.hasOwn(a,k)&&close(a[k],b[k],atol,rtol));
 return a===b;
}
export function materializedAttention(q,k,v,scale,valid){
 const d=q[0].length,w=v[0].length;
 checkMatrix(q,q.length,d);checkMatrix(k,k.length,d);checkMatrix(v,k.length,w);
 if(!Number.isFinite(scale)||scale<=0||scale>1)throw RangeError("scale");
 return q.map((row,i)=>{
   const allowed=k.map((key,j)=>({j,score:scale*row.reduce((s,x,l)=>s+x*key[l],0)})).filter(x=>valid(i,x.j));
   if(!allowed.length)return {valid:0,out:seq(w).map(()=>0)};
   const max=Math.max(...allowed.map(x=>x.score));
   const weights=allowed.map(x=>Math.exp(x.score-max)),sum=weights.reduce((a,b)=>a+b,0);
   return {valid:1,out:seq(w).map(l=>fp(allowed.reduce((s,x,j)=>s+weights[j]*v[x.j][l],0)/sum))};
 });
}
export const header=`import math
import numpy as np
from numba_cuda_mlir import cuda

`;
export const printResult=(name="out",device="out")=>`result = ${device}.copy_to_host()
print("${name} =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`;
export function blank(source){
 const start=source.indexOf("    # LEARNER_BODY_BEGIN\n"),end=source.indexOf("    # LEARNER_BODY_END\n");
 if(start<0||end<=start)throw Error("missing body markers");
 return source.slice(0,start)+"    # LEARNER_BODY_BEGIN\n    # Write the bounded kernel here.\n    pass\n"+source.slice(end);
}
