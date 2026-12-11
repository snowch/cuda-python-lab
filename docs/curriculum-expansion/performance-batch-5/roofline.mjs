export const title="What limits arithmetic throughput?";
export const prerequisite=["cache-reuse","registers","benchmark"];
export const explanation=`Arithmetic intensity is floating-point operations (FLOPs) per byte transferred at a specified memory level. Count an addition or multiplication as one FLOP; a fused multiply-add counts as two FLOPs by convention. For an idealized global-memory traffic model, reading one float32 value and writing one float32 result costs eight useful bytes per element. This ignores transactions, cache effects, write policy, spills and other traffic. It is a useful-byte assumption, not measured DRAM traffic. If a kernel performs four multiply-add updates per element, it has eight FLOPs and an ideal intensity of one FLOP/byte.

A roofline is a calculated upper bound: min(peak compute FLOP/s, memory bandwidth byte/s × intensity FLOP/byte). Use hypothetical decimal units: 100 GB/s and 400 GFLOP/s for a chosen arithmetic format held fixed throughout the model; the compute peak must correspond to the precision and instruction mix on real hardware. These invented values are not a GPU's FP32 or FP64 rating; their ridge point is 4 FLOP/byte. At intensity 1 the bandwidth ceiling is 100 GFLOP/s; at intensity 8 the compute ceiling is 400 GFLOP/s. Neither is a measured speed. Predict the ceiling as work increases at fixed useful bytes, then predict which ceiling changes when bandwidth doubles. Held out: 80 GB/s, 240 GFLOP/s, 12 FLOPs / 8 bytes. Explain why reducing actual traffic might help and why an upper bound cannot predict exact latency.

Run Four updates, then Eight updates. Each thread loads and stores float32 array elements and performs the recurrence x = 2*x + 1 a fixed number of times. This is a precision-neutral algorithmic FLOP exercise: Python floating literals may be lowered to a wider intermediate type, and exact small outputs and float32 storage do not prove FP32 arithmetic. Compare complete arrays, shape and dtype, not elapsed browser time. Work increases and outputs intentionally change. The CPU oracle uses the closed form (x+1)*2^steps - 1; the safe negative changes the added constant to zero. Held out: implement the recurrence on unseen inputs and step count. Inspect attributable emitted PTX when available for .f32/.f64 instruction types, conversions and fused operations; if unavailable mark intermediate precision unverified. Do not compare to an assumed FP32 peak. PTX is compiler evidence only; instruction count may differ, so count the stated algorithmic FLOPs, not measured executed instructions. Native follow-up: record actual DRAM bytes and elapsed kernel time for identical work using appropriate profiler counters; label hardware/version and memory level, never plot a calculated point as measured.`;
export function ceiling(flops,bytes,bandwidth,peak){
 if(![flops,bytes,bandwidth,peak].every(x=>Number.isFinite(x)&&x>0&&x<=1e6))throw RangeError("positive bounded units");
 const intensity=flops/bytes,ridge=peak/bandwidth,memoryCeiling=bandwidth*intensity;
 return {flops,usefulBytes:bytes,intensityFLOPPerByte:intensity,bandwidthGBPerS:bandwidth,peakGFLOPPerS:peak,ridgeFLOPPerByte:ridge,memoryCeilingGFLOPPerS:memoryCeiling,roofGFLOPPerS:Math.min(memoryCeiling,peak),limiting:memoryCeiling<peak?"Bandwidth":memoryCeiling>peak?"Compute":"Ridge"};
}
export const scenarios=[
 {label:"Increase work",question:"8 useful bytes, 100 GB/s, 400 GFLOP/s. Predict ceilings at 8,32,64 FLOPs.",rows:()=>[8,32,64].map(f=>ceiling(f,8,100,400))},
 {label:"Double bandwidth",question:"8 useful bytes, 16 FLOPs (intensity 2), peak 400 GFLOP/s. Predict the ceiling at 100 and 200 GB/s.",rows:()=>[100,200].map(b=>ceiling(16,8,b,400))},
 {label:"Held out",question:"80 GB/s, 240 GFLOP/s. Predict the ridge and ceiling at 12 and 24 FLOPs / 8 bytes.",rows:()=>[12,24].map(f=>ceiling(f,8,80,240))}
];
const values=[-2,0,1,3];
export const fixtures=[{id:"four",values,steps:4},{id:"eight",values,steps:8},{id:"wrong-add",values,steps:4,counterexample:true},{id:"held-out",values:[-3,2,5,0,-1],steps:5}];
export function expected(f){
 const power=2**f.steps;
 const out=f.values.map(x=>(x+1)*power-1),oracle={out,shape:[out.length],dtype:"float32"};
 return {oracle,observed:f.counterexample?{...oracle,out:f.values.map(x=>x*power)}:oracle};
}
export function program(f){return `import numpy as np
from numba_cuda_mlir import cuda

VALUES = ${JSON.stringify(f.values)}
STEPS = ${f.steps}

@cuda.jit
def repeat(values, out, n, steps):
    i = cuda.grid(1)
    if i < n:
        x = values[i]
        for j in range(steps):
            x = 2.0 * x + ${f.counterexample?"0.0":"1.0"}
        out[i] = x

n = len(VALUES)
assert 1 <= n <= 8 and 1 <= STEPS <= 8
values = cuda.to_device(np.array(VALUES, dtype=np.float32))
out = cuda.to_device(np.full(n, -9999, dtype=np.float32))
repeat[1, 8](values, out, n, STEPS)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`;}
