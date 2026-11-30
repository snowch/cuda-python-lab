// Research #106: explicit diagnostic variant, NOT debugger stepping.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';

const UNWRITTEN=0xffffffff, N=3, WORDS=7;
const A=[1,2,3], B=[10,20,30];
const sha=x=>createHash('sha256').update(x).digest('hex');
const emit=(kind,detail={})=>writeFileSync(1,JSON.stringify({kind,...detail})+'\n');
const bytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
const encode=s=>Buffer.from(s+'\0');
function oracle(blocks,diagnostic) {
  const output=Array(N).fill(UNWRITTEN);
  const trace=Array(blocks*2*WORDS).fill(UNWRITTEN);
  for(let i=0;i<N;i++) if(i<blocks*2) output[i]=A[i]+B[i];
  if(diagnostic) for(let block=0;block<blocks;block++) for(let thread=0;thread<2;thread++) {
    const i=block*2+thread, valid=i<N;
    trace.splice(i*WORDS,WORDS,block,thread,i,Number(valid),valid?A[i]:UNWRITTEN,valid?B[i]:UNWRITTEN,valid?A[i]+B[i]:UNWRITTEN);
  }
  return {output,trace};
}
function ptx(diagnostic) {
  const records=diagnostic ? [
    'ld.param.u64 %rd4, [trace];',
    'mul.wide.u32 %rd5, %r4, 28;',
    'add.u64 %rd4, %rd4, %rd5;',
    'st.global.u32 [%rd4], %r1;',
    'st.global.u32 [%rd4+4], %r2;',
    'st.global.u32 [%rd4+8], %r4;',
    'st.global.u32 [%rd4+12], %r5;',
    'st.global.u32 [%rd4+16], %r6;',
    'st.global.u32 [%rd4+20], %r7;',
    'st.global.u32 [%rd4+24], %r8;'
  ].join('\n  ') : '';
  return [
    '.version 7.0','.target sm_70','.address_size 64',
    '.visible .entry vector_add(.param .u64 a, .param .u64 b, .param .u64 out, .param .u64 trace)',
    '{','.reg .pred %p;','.reg .b32 %r<10>;','.reg .b64 %rd<9>;',
    '  mov.u32 %r1, %ctaid.x;','  mov.u32 %r2, %tid.x;','  mov.u32 %r3, %ntid.x;',
    '  mad.lo.u32 %r4, %r1, %r3, %r2;',
    '  setp.lt.u32 %p, %r4, 3;',
    '  selp.u32 %r5, 1, 0, %p;',
    '  mov.u32 %r6, 0xffffffff;','  mov.u32 %r7, 0xffffffff;','  mov.u32 %r8, 0xffffffff;',
    '  @!%p bra RECORD;',
    '  ld.param.u64 %rd1, [a];','  ld.param.u64 %rd2, [b];','  ld.param.u64 %rd3, [out];',
    '  mul.wide.u32 %rd5, %r4, 4;',
    '  add.u64 %rd6, %rd1, %rd5;','  add.u64 %rd7, %rd2, %rd5;','  add.u64 %rd8, %rd3, %rd5;',
    '  ld.global.u32 %r6, [%rd6];','  ld.global.u32 %r7, [%rd7];',
    '  add.u32 %r8, %r6, %r7;','  st.global.u32 [%rd8], %r8;',
    'RECORD:', '  '+records, '  ret;', '}',''
  ].join('\n');
}
function fixtureChecks() {
  assert.deepEqual(oracle(2,true),{output:[11,22,33],trace:[0,0,0,1,1,10,11,0,1,1,1,2,20,22,1,0,2,1,3,30,33,1,1,3,0,UNWRITTEN,UNWRITTEN,UNWRITTEN]});
  assert.deepEqual(oracle(1,true),{output:[11,22,UNWRITTEN],trace:[0,0,0,1,1,10,11,0,1,1,1,2,20,22]});
  assert.deepEqual(oracle(2,false),{output:[11,22,33],trace:Array(28).fill(UNWRITTEN)});
  assert.deepEqual(oracle(1,false),{output:[11,22,UNWRITTEN],trace:Array(14).fill(UNWRITTEN)});
}
async function main() {
  fixtureChecks();
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--oracle-only') {
    for(const blocks of [2,1]) for(const diagnostic of [false,true]) emit('cpu-oracle',{blocks,threads:2,diagnostic,...oracle(blocks,diagnostic)});
    return;
  }
  assert.ok(args.length===2||args.length===3,'usage: probe.mjs 2|1 plain|diagnostic [vendor-directory]');
  assert.ok(['1','2'].includes(args[0])&&['plain','diagnostic'].includes(args[1]),'invalid fixture');
  const blocks=Number(args[0]), diagnostic=args[1]==='diagnostic';
  const vendor=args[2]??fileURLToPath(new URL('../../../vendor/',import.meta.url));
  const source=ptx(diagnostic);
  const expected=oracle(blocks,diagnostic);
  emit('start',{evidenceKind:'explicit functional PTX experiment; not stepping or timing',node:process.version,platform:process.platform,arch:process.arch,blocks,threads:2,diagnostic,ptx:source,ptxSha256:sha(source),inputs:{a:A,b:B},expected});
  const load=(name,expectedHash)=>{
    const gzip=readFileSync(join(vendor,name)), raw=gunzipSync(gzip);
    assert.equal(sha(raw),expectedHash,name);
    emit('asset',{name,rawSha256:sha(raw),rawBytes:raw.length,gzipSha256:sha(gzip)});
    return raw;
  };
  const glue=load('gpgpu-sim.js.gz','fdc787d13622f972f89a93ede2835d5ddba4db1992d3f7df360fe3735ad4ee7d');
  const wasm=load('gpgpu-sim.wasm.gz','59fa21ccd1a1f3b4e82e51a7436c925aad72e1b8f415eabee81fbac231708919');
  emit('exports',{exports:WebAssembly.Module.exports(new WebAssembly.Module(wasm))});
  const dir=mkdtempSync(join(tmpdir(),'cuda106-'));
  try {
    const file=join(dir,'sim.cjs');writeFileSync(file,glue);
    const factory=createRequire(import.meta.url)(file);
    const m=await factory({wasmBinary:wasm,print:x=>emit('sim-log',{channel:'stdout',text:String(x)}),printErr:x=>emit('sim-log',{channel:'stderr',text:String(x)})});
    function temp(data,fn) {
      const p=m._malloc(data.length);assert.ok(p,'host allocation');
      try {m.HEAPU8.set(data,p);return fn(p);} finally {m._free(p);}
    }
    emit('stage',{name:'load'});
    assert.equal(temp(encode(source),p=>m._load_module(p)),0);
    function allocate(values) {
      const data=Uint32Array.from(values), address=m._allocate_buffer(data.byteLength)>>>0;
      assert.ok(address&&address%4===0,'device allocation');
      temp(bytes(data),p=>m._upload_buffer(address,p,data.byteLength));
      return {address,data};
    }
    const a=allocate(A), b=allocate(B), out=allocate(Array(N).fill(UNWRITTEN)), trace=allocate(Array(blocks*2*WORDS).fill(UNWRITTEN));
    const packet=new Uint8Array(64), view=new DataView(packet.buffer);
    [a,b,out,trace].forEach((x,i)=>view.setBigUint64(i*8,BigInt(x.address),true));
    for(let i=0;i<4;i++){view.setUint32(32+4*i,8,true);view.setUint32(48+4*i,8*i,true);}
    emit('stage',{name:'launch',addresses:[a,b,out,trace].map(x=>x.address),allocationBytes:[a,b,out,trace].map(x=>x.data.byteLength)});
    const rc=temp(encode('vector_add'),label=>temp(packet,p=>m._launch_kernel(label,p,p+32,p+48,4,blocks,1,1,2,1,1)));
    emit('launch-return',{rc});assert.equal(rc,0);
    function download(x) {
      // ABI: host destination first, device source second (pinned production readBack).
      const hostScratch=new Uint8Array(x.data.byteLength).fill(0xa5);
      temp(hostScratch,hostDestination=>{
        m._download_buffer(hostDestination,x.address,x.data.byteLength);
        bytes(x.data).set(m.HEAPU8.subarray(hostDestination,hostDestination+x.data.byteLength));
      });
      return Array.from(x.data);
    }
    const actual={output:download(out),trace:download(trace)};
    emit('readback',{actual,expected});
    assert.deepEqual(actual,expected);
    emit('complete',{matches:true,wasmCapacityBytes:m.HEAPU8.buffer.byteLength});
  } finally {rmSync(dir,{recursive:true,force:true});}
}
main().catch(error=>{emit('fatal',{message:String(error),stack:error.stack});process.exitCode=1;});
