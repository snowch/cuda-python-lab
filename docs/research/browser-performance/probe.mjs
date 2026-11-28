// Research-only direct PTX probe; no production runner changes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';

const PTX = `.version 6.4
.target sm_70
.address_size 64
.visible .entry probe(.param .u64 input, .param .u64 output,
                     .param .u32 stride, .param .u32 gap) {
    .reg .u32 %r<8>;
    .reg .u64 %rd<7>;
    ld.param.u64 %rd1, [input];
    ld.param.u64 %rd2, [output];
    ld.param.u32 %r1, [stride];
    ld.param.u32 %r2, [gap];
    mov.u32 %r3, %tid.x;
    mul.lo.u32 %r4, %r3, %r1;
    add.u32 %r5, %r4, %r2;
    mul.wide.u32 %rd3, %r4, 4;
    mul.wide.u32 %rd4, %r5, 4;
    add.u64 %rd3, %rd1, %rd3;
    add.u64 %rd4, %rd1, %rd4;
    ld.global.u32 %r6, [%rd3];
    ld.global.u32 %r7, [%rd4];
    add.u32 %r6, %r6, %r7;
    mul.wide.u32 %rd5, %r3, 4;
    add.u64 %rd5, %rd2, %rd5;
    st.global.u32 [%rd5], %r6;
    ret;
}
`;
const N = 32, GAP = 2048, SIZE = 3072;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const bytes = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const encode = s => Buffer.from(s+'\0');
const cases = [
  {name:'contiguous-reuse', stride:1, gap:0},
  {name:'strided-reuse', stride:32, gap:0},
  {name:'contiguous-disjoint', stride:1, gap:GAP},
  {name:'strided-disjoint', stride:32, gap:GAP},
  {name:'disjoint-negative-control', stride:1, gap:GAP, change:true}
];
function fixture(c) {
  const input = new Uint32Array(SIZE).fill(0x12345678);
  for (let lane=0; lane<N; lane++) {
    for (const start of [0,GAP]) for (const stride of [1,32]) {
      input[start + lane*stride] = lane+1;
    }
  }
  if(c.change) input[GAP+7] += 1000;
  const expected = Array.from({length:N}, (_,i)=>2*(i+1)+(c.change&&i===7?1000:0));
  const indexed = Array.from({length:N}, (_,i)=>(input[i*c.stride]+input[i*c.stride+c.gap])>>>0);
  assert.deepEqual(indexed, expected);
  return {input,expected};
}
function sectorModel(c,base) {
  const sectors = off => new Set(Array.from({length:N}, (_,i)=>Math.floor((base+4*(off+i*c.stride))/32)));
  const first=sectors(0),second=sectors(c.gap);
  return {first:first.size, second:second.size, union:new Set([...first,...second]).size};
}
function oracle() {
  const records=cases.map(c=>{const {input,expected}=fixture(c);return {...c,inputSha256:sha(bytes(input)),expected,aligned32ByteSectorModel:sectorModel(c,0)}});
  assert.deepEqual(records.slice(0,4).map(r=>r.aligned32ByteSectorModel),[
    {first:4,second:4,union:4},{first:32,second:32,union:32},
    {first:4,second:4,union:8},{first:32,second:32,union:64}]);
  assert.ok(records.slice(0,4).every(r=>r.inputSha256===records[0].inputSha256));
  assert.equal(records[4].expected[7],1016);
  return {evidenceKind:'CPU oracle and address-sector calculation only',ptxSha256:sha(PTX),grid:[1,1,1],block:[32,1,1],logicalLoads:64,logicalStores:32,records};
}
function inspect(vendor) {
  const read = (name,expected) => {
    const gz=readFileSync(join(vendor,name)), raw=gunzipSync(gz);
    assert.equal(sha(raw),expected,`unexpected pinned asset: ${name}`);
    return {raw,info:{name,gzipBytes:gz.length,rawBytes:raw.length,gzipSha256:sha(gz),rawSha256:sha(raw)}};
  };
  const glue=read('gpgpu-sim.js.gz','fdc787d13622f972f89a93ede2835d5ddba4db1992d3f7df360fe3735ad4ee7d');
  const wasm=read('gpgpu-sim.wasm.gz','59fa21ccd1a1f3b4e82e51a7436c925aad72e1b8f415eabee81fbac231708919');
  const mod=new WebAssembly.Module(wasm.raw);
  const text=wasm.raw.toString('latin1');
  const config=text.match(/-gpgpu_[^\x00\r\n]+/g)?.filter(s=>/^-gpgpu_(ptx_sim_mode|ptx_force_max_capability|n_clusters|n_mem |clock_domains |shader_registers|shader_core_pipeline|shader_cta|cache:dl[12] |scheduler |shmem_num_banks)/.test(s))??[];
  return {glue,wasm,mod,info:{assets:[glue.info,wasm.info],exports:WebAssembly.Module.exports(mod),embeddedConfigStrings:[...new Set(config)]}};
}
async function run(factory, wasm, c, repeat) {
  const logs=[];
  const m=await factory({wasmBinary:wasm,print:s=>logs.push({channel:'stdout',text:String(s)}),printErr:s=>logs.push({channel:'stderr',text:String(s)})});
  function temp(data,fn) {
    const p=m._malloc(data.length);assert.ok(p,'host temporary allocation');
    try {m.HEAPU8.set(data,p);return fn(p);} finally {m._free(p);}
  }
  try {
    const {input,expected}=fixture(c);
    assert.equal(temp(encode(PTX),p=>m._load_module(p)),0,'PTX module load');
    const a=m._allocate_buffer(input.byteLength)>>>0, b=m._allocate_buffer(N*4)>>>0;
    assert.ok(a&&b&&a%4===0&&b%4===0,'device allocation');
    temp(bytes(input),p=>m._upload_buffer(a,p,input.byteLength));
    const packet=new Uint8Array(64), view=new DataView(packet.buffer);
    [a,b,c.stride,c.gap].forEach((x,i)=>view.setBigUint64(8*i,BigInt(x),true));
    [8,8,4,4].forEach((x,i)=>view.setUint32(32+4*i,x,true));
    [0,8,16,20].forEach((x,i)=>view.setUint32(48+4*i,x,true));
    const launches=[];
    for(let launch=0;launch<2;launch++) {
      const output=new Uint32Array(N).fill(0xdeadbeef);
      temp(bytes(output),p=>m._upload_buffer(b,p,output.byteLength));
      const start=logs.length, t=performance.now();
      const rc=temp(encode('probe'),label=>temp(packet,p=>m._launch_kernel(label,p,p+32,p+48,4,1,1,1,N,1,1)));
      const hostElapsedMs=performance.now()-t;
      assert.equal(rc,0,'kernel launch');
      temp(bytes(output),p=>{m._download_buffer(p,b,output.byteLength);bytes(output).set(m.HEAPU8.subarray(p,p+output.byteLength));});
      assert.deepEqual(Array.from(output),expected);
      launches.push({launch:launch+1,actual:Array.from(output),expected,hostElapsedMs,logFrom:start,logTo:logs.length});
    }
    return {name:c.name,repeat,inputSha256:sha(bytes(input)),deviceAddresses:{input:a,output:b},addressSectorModel:sectorModel(c,a),launches,logs,exposedModuleFunctions:Object.keys(m).filter(x=>/^_/.test(x)&&typeof m[x]==='function')};
  } catch(error) {console.error(JSON.stringify({case:c.name,repeat,error:String(error),logs},null,2));throw error;}
}
const flags=new Set(process.argv.slice(2).filter(x=>x.startsWith('--')));
const vendor=process.argv.slice(2).find(x=>!x.startsWith('--'))??fileURLToPath(new URL('../../../vendor/',import.meta.url));
const cpu=oracle();
if(flags.has('--oracle-only')) console.log(JSON.stringify(cpu,null,2));
else {
  const {glue,wasm,info}=inspect(vendor);
  if(flags.has('--inspect-only')) console.log(JSON.stringify(info,null,2));
  else {
    const dir=mkdtempSync(join(tmpdir(),'cuda59-'));
    try {
      const file=join(dir,'sim.cjs');writeFileSync(file,glue.raw);
      const factory=createRequire(import.meta.url)(file);
      const records=[];
      for(const c of cases) for(let repeat=1;repeat<=2;repeat++) records.push(await run(factory,wasm.raw,c,repeat));
      console.log(JSON.stringify({evidenceKind:'direct functional PTX execution; no GPU performance counters',node:process.version,info,cpu,records},null,2));
    } finally {rmSync(dir,{recursive:true,force:true});}
  }
}
