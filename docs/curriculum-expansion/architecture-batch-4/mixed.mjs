export const title="What changes when inputs use fewer bits?";
export const prerequisite=["precision","vector-add"];
export const explanation=`Binary16 (FP16) stores 16 bits: sign, five exponent bits and ten explicit fraction bits. FP32 has eight exponent bits and 23 explicit fraction bits. Near 1, consecutive binary16 numbers differ by 2^-10; near 2048 they differ by 2. A halfway value rounds to the representation with even low significand bit (round-to-nearest, ties-to-even). Binary16 has maximum finite magnitude 65504 and subnormal values below 2^-14. This teaching model rounds finite inputs of magnitude at most 65504; it does not implement arbitrary binary16 arithmetic.

Select Near one. Predict the sum of 1 + 2^-11 and -1 before and after rounding both inputs to binary16. Step through original FP32 inputs, rounded inputs and FP32 addition. Compare 0.00048828125 with 0. Select Near 2048: 2049 and -2048. Why does rounding lose the difference of 1? Challenge: 2051 is halfway between 2050 and 2052. Predict which wins before stepping.

An accumulator is a running total. Select Running total: 2049, 1, -2048. Start three totals at zero: original FP32 terms with FP32 accumulation, binary16-rounded terms with FP32 accumulation, and the same rounded terms with hypothetical binary16 accumulation. Predict each next total before pressing Next. Each addition rounds to its accumulator format. Which total loses the input difference of 1? Which loses the next term of 1 because the accumulator itself rounds? Then select Small term: 2048, 2^-24, -2048. Predict whether even FP32 accumulation retains that tiny term. Both are calculated examples, not device FP16 execution.\n\nRun Original and CPU-rounded in the real editor. The GPU kernel adds one pair of FP32 values per thread; it does not perform a multi-term reduction. In CPU-rounded, the host first quantizes to binary16 and widens to FP32 before transfer. No FP16 device storage, conversion or arithmetic is demonstrated by this fallback. The separate browser capability probe stopped at cuda.to_device: this runner rejects FP16 device arrays. The fallback rounds on the CPU and uses FP32 device arrays; no FP16 device conversion, arithmetic or tensor-core execution has been established. Compare out, shape and dtype with the independent reference. Change + to - and restore. In Held out, implement FP32 addition yourself for fresh pairs; explain why widening cannot recover lost bits. Exact binary fixture values permit exact comparisons; general numerical experiments need a justified tolerance and higher-precision reference. Matrix multiplication introduces multiple products and an accumulator; cooperative tensor-core operations need a supported binding/device, not assumed here.`;
export function half(x){
  if(!Number.isFinite(x)||Math.abs(x)>65504)throw new RangeError("Finite bounded input required");
  if(x===0)return x;
  const a=Math.abs(x),step=2**Math.max(-24,Math.floor(Math.log2(a))-10);
  const q=a/step,lo=Math.floor(q),fraction=q-lo;
  const nearest=fraction<0.5?lo:fraction>0.5?lo+1:lo+(lo%2);
  return Math.sign(x)*nearest*step;
}
export function precisionRows(a,b){
  const h=[half(a),half(b)];
  return [
    {stage:"Original FP32 inputs",a:Math.fround(a),b:Math.fround(b),sum:null},
    {stage:"Binary16 rounding (calculation)",a:h[0],b:h[1],sum:null},
    {stage:"FP32 addition",a:h[0],b:h[1],sum:Math.fround(h[0]+h[1]),originalSum:Math.fround(Math.fround(a)+Math.fround(b))}
  ];
}
// A bounded three-term sum. Round each input and each accumulator update
// separately; no arbitrary FP16 arithmetic or hardware timing is implied.
export function accumulationRows(terms){
  if(!Array.isArray(terms)||terms.length!==3||terms.some(x=>!Number.isFinite(x)||Math.abs(x)>4096))
    throw new RangeError("Three finite terms of magnitude at most 4096 required");
  let original=0,wide=0,narrow=0;
  const rows=[{stage:"Start: each accumulator is zero",term:null,roundedTerm:null,originalFP32Total:0,roundedFP32Total:0,hypotheticalFP16Total:0}];
  for(const [i,x] of terms.entries()){
    const fp32=Math.fround(x),rounded=half(fp32);
    original=Math.fround(original+fp32);
    wide=Math.fround(wide+rounded);
    narrow=half(narrow+rounded);
    rows.push({stage:"Add term "+(i+1),term:fp32,roundedTerm:rounded,originalFP32Total:original,roundedFP32Total:wide,hypotheticalFP16Total:narrow});
  }
  return rows;
}
export const scenarios=[
  {label:"Near one",rows:()=>precisionRows(1+2**-11,-1)},
  {label:"Near 2048",rows:()=>precisionRows(2049,-2048)},
  {label:"Odd halfway",rows:()=>precisionRows(2051,-2048)},
  {label:"Running total",question:"Terms: 2049, 1, −2048. Predict the three final totals, then predict each addition before revealing it.",rows:()=>accumulationRows([2049,1,-2048])},
  {label:"Small term",question:"Terms: 2048, 2⁻²⁴, −2048. Will even FP32 keep the tiny term? Predict before stepping.",rows:()=>accumulationRows([2048,2**-24,-2048])}
];
// Explicit independently calculated binary fractions; not produced by half().
const a=[1.00048828125,2049,2051],b=[-1,-2048,-2048];
export const fixtures=[
  {id:"original",a,b,rounded:false,correct:[0.00048828125,1,3]},
  {id:"cpu-rounded",a,b,rounded:true,correct:[0,0,4]},
  {id:"subtract",a,b,rounded:true,correct:[0,0,4],wrong:[2,4096,4100],counterexample:true},
  {id:"held-out",a:[-2049,1.00146484375,2**-24,2**-25,65504],b:[2048,-1,-(2**-24),0,-65504],rounded:true,correct:[0,0.001953125,0,0,0]}
];
export function expected(f){
  const oracle={out:f.correct,shape:[f.correct.length],dtype:"float32"};
  return {oracle,observed:f.counterexample?{...oracle,out:f.wrong}:oracle};
}
export function program(f){
  return `import numpy as np
from numba_cuda_mlir import cuda

A = ${JSON.stringify(f.a)}
B = ${JSON.stringify(f.b)}
ROUNDED = ${f.rounded?"True":"False"}

@cuda.jit
def add(a, b, out, n):
    i = cuda.grid(1)
    if i < n:
        out[i] = a[i] ${f.counterexample?"-":"+"} b[i]

n = len(A)
assert 1 <= n <= 8 and len(B) == n
assert all(np.isfinite(v) and abs(v) <= 65504 for v in A+B)
a = np.array(A, dtype=np.float32)
b = np.array(B, dtype=np.float32)
if ROUNDED:
    # Host quantization, device arrays remain FP32.
    a = a.astype(np.float16).astype(np.float32)
    b = b.astype(np.float16).astype(np.float32)
da, db = cuda.to_device(a), cuda.to_device(b)
out = cuda.to_device(np.full(n, -9999, dtype=np.float32))
add[(n+3)//4, 4](da, db, out, n)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`;
}
export const probe=`import numpy as np
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32

@cuda.jit
def widen(a, out, n):
    i = cuda.grid(1)
    if i < n:
        out[i] = float32(a[i])

a = cuda.to_device(np.array([1.00048828125, 2049.0, 2051.0], dtype=np.float16))
out = cuda.to_device(np.full(3, -9999, dtype=np.float32))
widen[1, 4](a, out, 3)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`;
export const probeExpected={out:[1,2048,2052],shape:[3],dtype:"float32"};
