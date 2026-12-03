export const title="Quantise storage, then reconstruct";
export const prerequisite=["mastery-mixed-precision","mastery-gemm"];
export const intro="Quantisation stores a real value x as an integer q. Scale s gives the spacing between reconstructed values; zero point z is the integer representing real zero. Here signed symmetric int8 uses z=0 and reserves −128: q is limited to −127…127. Round halfway values to the even integer, then clip to the allowed range. Reconstruct as s × (q−z). A wider compute or accumulator format does not restore discarded information.";
export const domain="Inputs are bounded dyadic numbers (multiples of 1/16, |x|≤64); scales 1/16, 1/8, 1/4, 1/2, 1, 2. Signed error is reconstruction minus input. Storage counts one byte per integer and four bytes per FP32 scale; z=0 is implicit. A channel is a row here; per-channel uses one scale per row. Zero-only automatic scale is 1; never divide by zero. No speed, native int8 tensor operation or arbitrary FP rounding claim.";
export const reference=["ONNX QuantizeLinear v21 (ties-to-even, saturation; this model chooses narrower symmetric range)","https://onnx.ai/onnx/operators/onnx__QuantizeLinear.html#quantizelinear-21"];
export function quantise(channels,scales){
 if(!Array.isArray(channels)||channels.length<1||channels.length>4||!Array.isArray(scales)||![1,channels.length].includes(scales.length)||scales.some(s=>![.0625,.125,.25,.5,1,2].includes(s)))throw RangeError("bounded scales");
 let count=0;const rows=channels.map((a,i)=>{if(!Array.isArray(a)||!a.length||a.length>8||a.some(x=>!Number.isFinite(x)||Math.abs(x)>64||!Number.isInteger(x*16)))throw RangeError("bounded dyadic input");
 const s=scales.length===1?scales[0]:scales[i];return a.map(x=>{count++;const v=x/s,f=Math.floor(v),d=v-f;const n=d<.5?f:d>.5?f+1:f%2===0?f:f+1;const q=Math.max(-127,Math.min(127,n))||0,reconstructed=q*s;return {x,s,q,reconstructed,error:reconstructed-x,absolute:Math.abs(reconstructed-x),clipped:q!==n};});});
 return {rows,bytes:count+4*scales.length,fp32Bytes:4*count,maxError:Math.max(...rows.flat().map(r=>r.absolute))};
}
export function zeroOnlyScale(a){if(!a.length||a.some(x=>x!==0))throw RangeError("zero-only case");return 1;}
export const worked=[[-40,-.5,.375,1,40]], outlier=[[.125,.375,-.375],[32,-32,1]];
function rows(a,s){const v=quantise(a,s);return [...v.rows.flatMap((ch,i)=>ch.map(r=>({Channel:i,...r}))),{"Quantised bytes":v.bytes,"FP32 bytes":v.fp32Bytes,"Maximum absolute error":v.maxError}];}
export const scenarios=[
 {label:"Worked: signed ties and clipping",question:"Scale 0.25; x = −40, −0.5, 0.375, 1, 40. Predict the five q values; then reveal each row.",rows:()=>rows(worked,[.25])},
 {label:"Compare: larger scale",question:"Same values, scale 0.5. Predict which clipping disappears and which small values lose precision.",rows:()=>rows(worked,[.5])},
 {label:"Compare: per-channel",question:"Rows [0.125, 0.375, −0.375] and [32, −32, 1]. Compare shared scale 0.5 with row scales 0.125 and 0.5. Include metadata.",rows:()=>[{"Shared scale 0.5: maximum absolute error":quantise(outlier,[.5]).maxError,"Shared scale bytes":quantise(outlier,[.5]).bytes},...rows(outlier,[.125,.5])]},
 {label:"Zero-only",question:"All inputs [0,0] are zero. Choose nonzero scale 1; predict reconstruction.",rows:()=>rows([[0,0]],[zeroOnlyScale([0,0])])},
 {label:"Independent",question:"New row [−0.625, 0.625, 32, 0], scale 0.25. Enter q values in order, then total storage bytes (five comma-separated numbers).",check:s=>/^\s*-2\s*,\s*2\s*,\s*127\s*,\s*0\s*,\s*8\s*$/.test(s),hint:"Halfway values choose even; clip after rounding; include one FP32 scale.",rows:()=>rows([[-.625,.625,32,0]],[.25]),teachBack:"Explain why a float32 accumulator cannot recover clipped inputs."}
];
// Actual scalar dequantisation candidate; staged pending exact-source WASM acceptance.
// Fixed dyadic integer inputs held as int32 on this backend, NOT int8 storage.
export const fixtures=[{id:"worked",q:[-127,-2,2,4,127],scale:.25},{id:"safe-negative",q:[-3,0,3],scale:.5,wrong:true},{id:"held-out",q:[-2,2,127,0],scale:.25}];
export function expected(f){const out=f.q.map(q=>q*f.scale),oracle={out,shape:[out.length],dtype:"float32"};return {oracle,observed:{...oracle,out:f.blank?out.map(()=>-9999):f.wrong?f.q.slice():out}};}
export function program(f){const body=f.blank?"    pass":f.wrong?"    i = cuda.grid(1)\n    if i < n:\n        out[i] = q[i]":"    i = cuda.grid(1)\n    if i < n:\n        out[i] = q[i] * scale";
return "import numpy as np\nfrom numba import cuda\n\n@cuda.jit\ndef reconstruct(q, out, n, scale):\n"+body+"\n\nq = np.array("+JSON.stringify(f.q)+", dtype=np.int32)\nout = np.array("+JSON.stringify(f.q.map(()=>-9999))+", dtype=np.float32)\ndq = cuda.to_device(q)\ndout = cuda.to_device(out)\nreconstruct[1, 8](dq, dout, "+f.q.length+", np.float32("+f.scale+"))\nout = dout.copy_to_host()\nprint('out =', out.tolist())\nprint('shape =', list(out.shape))\nprint('dtype =', out.dtype)\n";}
