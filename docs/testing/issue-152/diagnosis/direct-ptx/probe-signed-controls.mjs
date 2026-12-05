import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {gunzipSync} from 'node:zlib';
const root='/workspace/sim-152';
const releaseRoot='/workspace/119-publication/attempt-20261204T230138Z-14011/releases/e346e9ae9804c838af6b8c5019086084176e8d4992a5e9c5257dfb08521f10eb';
const {compatiblePtx}=await import(releaseRoot+'/gpgpu-device.mjs');
const sha=x=>createHash('sha256').update(x).digest('hex'),emit=x=>console.log(JSON.stringify(x)),bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
const gz=name=>gunzipSync(readFileSync(root+'/vendor/'+name)),glue=gz('gpgpu-sim.js.gz'),wasm=gz('gpgpu-sim.wasm.gz');
assert.equal(sha(glue),'fdc787d13622f972f89a93ede2835d5ddba4db1992d3f7df360fe3735ad4ee7d');
assert.equal(sha(wasm),'59fa21ccd1a1f3b4e82e51a7436c925aad72e1b8f415eabee81fbac231708919');
assert.equal(sha(wasm),sha(readFileSync(releaseRoot+'/runtime/gpgpu-sim.wasm')));
const tmp=mkdtempSync(join(tmpdir(),'cuda152-'));
writeFileSync(tmp+'/sim.cjs',glue);
const factory=createRequire(import.meta.url)(tmp+'/sim.cjs');
const encode=x=>new TextEncoder().encode(x+'\0');
const ptxHeader='.version 6.0\n.target sm_70\n.address_size 64\n';
const simpleTest=ptxHeader+`.visible .entry probe(.param .u64 output) {
.reg .b64 %rd<9>;
.reg .b32 %r<9>;
.reg .pred %p;
ld.param.u64 %rd1, [output];
mov.b64 %rd2, 1;
cvt.rn.f64.s64 %rd3, %rd2;
st.global.b64 [%rd1], %rd3;
mov.b64 %rd4, 0d4000000000000000;
st.global.b64 [%rd1+8], %rd4;
div.rn.f64 %rd5, %rd4, %rd3;
st.global.b64 [%rd1+16], %rd5;
cvt.rn.f32.f64 %r1, %rd5;
cvt.f64.f32 %rd6, %r1;
st.global.b64 [%rd1+24], %rd6;
ex2.approx.f32 %r2, %r1;
cvt.f64.f32 %rd7, %r2;
st.global.b64 [%rd1+32], %rd7;
setp.leu.f64 %p, %rd3, 0d0000000000000000;
selp.b64 %rd8, %rd4, %rd3, %p;
st.global.b64 [%rd1+40], %rd8;
ret;
}
`;
const params=(count)=>ptxHeader+`.visible .entry probe(${Array.from({length:count},(_,i)=>'.param .u64 p'+i).join(', ')}) {
.reg .u64 %r<3>;
ld.param.u64 %r1, [p0];
ld.param.u64 %r2, [p${count-1}];
st.global.u64 [%r1], %r2;
ret;
}
`;
const rawControl=ptxHeader+`.visible .entry probe(.param .u64 output) {
.reg .b64 %rd<8>;
.reg .b32 %r<8>;
ld.param.u64 %rd1, [output];
mov.b64 %rd2, 1;
st.global.b64 [%rd1], %rd2;
cvt.rn.f64.s64 %rd3, %rd2;
st.global.b64 [%rd1+8], %rd3;
cvt.rn.f32.s64 %r1, %rd2;
cvt.f64.f32 %rd4, %r1;
st.global.b64 [%rd1+16], %rd4;
mov.b64 %rd5, -3;
st.global.b64 [%rd1+24], %rd5;
cvt.rn.f64.s64 %rd6, %rd5;
st.global.b64 [%rd1+32], %rd6;
mov.b32 %r2, -3;
cvt.rn.f64.s32 %rd7, %r2;
st.global.b64 [%rd1+40], %rd7;
ret;
}
`;
const tests=[{name:'signed-controls',ptx:rawControl,slots:1,expected:[1,1,1,-3,-3,-3],floating:true,mixed:true}];
emit({kind:'start',evidence:'raw PTX direct functional machine, pinned simulator WASM only',node:process.version,glueSha256:sha(glue),wasmSha256:sha(wasm),adapter:sha(readFileSync(releaseRoot+'/gpgpu-device.mjs'))});
try{
for(const test of tests){
 const ptx=compatiblePtx(test.ptx), count=test.slots, trace=[];
 writeFileSync(new URL(test.name+'.ptx',import.meta.url),test.ptx);
 writeFileSync(new URL(test.name+'.compatible.ptx',import.meta.url),ptx);
 emit({kind:'case-start',name:test.name,slots:count,ptxSha256:sha(test.ptx),compatibleSha256:sha(ptx)});
 try{
 const module=await factory({wasmBinary:wasm,print:x=>trace.push(x),printErr:x=>trace.push(x)});
 const temp=(array,fn)=>{const p=module._malloc(array.length); if(!p)throw Error('no temp storage'); try{module.HEAPU8.set(array,p);return fn(p);}finally{module._free(p);}};
 const load=temp(encode(ptx),p=>module._load_module(p));assert.equal(load,0);
 const out=test.floating ? new Float64Array(6).fill(NaN) : new BigUint64Array(1).fill(0xdeadbeefn);
 const pointer=module._allocate_buffer(out.byteLength)>>>0;
 temp(bytes(out),p=>module._upload_buffer(pointer,p,out.byteLength));
 const packet=new Uint8Array(16*count), view=new DataView(packet.buffer);
 for(let i=0;i<count;i++){view.setBigUint64(i*8,BigInt(i===0?pointer:i),true);view.setUint32(count*8+i*4,8,true);view.setUint32(count*12+i*4,i*8,true);}
 const rc=temp(encode('probe'),label=>temp(packet,p=>module._launch_kernel(label,p,p+8*count,p+12*count,count,1,1,1,1,1,1)));
 temp(bytes(out),p=>{module._download_buffer(p,pointer,out.byteLength);bytes(out).set(module.HEAPU8.subarray(p,p+out.byteLength));});
 const rawBits=new DataView(out.buffer),values=test.mixed?[Number(rawBits.getBigInt64(0,true)),out[1],out[2],Number(rawBits.getBigInt64(24,true)),out[4],out[5]]:[...out].map(v=>typeof v==='bigint'?Number(v):Number.isFinite(v)?v:String(v));
 emit({kind:'result',name:test.name,rc,values,expected:test.expected??null,expectedRc:test.expectedRc??0,matches:rc===(test.expectedRc??0)&&(test.expected===undefined||JSON.stringify(values)===JSON.stringify(test.expected))});
 }catch(e){emit({kind:'error',name:test.name,error:String(e),stack:e.stack});}
 writeFileSync(new URL(test.name+'.sim.log',import.meta.url),trace.join('\n'));
}
}finally{rmSync(tmp,{recursive:true,force:true});}
