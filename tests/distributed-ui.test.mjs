import assert from "node:assert/strict";
import {test} from "node:test";
import {spawnSync} from "node:child_process";
import {readFile,mkdir,writeFile,appendFile,stat} from "node:fs/promises";
import {resolve} from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {chapters} from "../src/distributed-model.mjs";

// One required invocation; no selective pass, retry, or concurrent browser processes.
// A fresh Node/Chromium/server per viewport/theme bounds cumulative process pressure.
const out=process.env.A170_UI??resolve("test-results","distributed-"+process.pid+"-"+Date.now());
if(!out)throw Error("Set A170_UI to a new external directory");
const widths=[320,390,820,1440],themes=["light","dark"],labs=Object.keys(chapters);
const worker=fileURLToPath(new URL("./distributed-ui-worker.mjs",import.meta.url));
test("A170 production: complete 32-journey process-isolated matrix",{timeout:2500000},async t=>{
 const root=resolve(out);
 await mkdir(resolve(root,".."),{recursive:true});
 await mkdir(root,{recursive:false});
 const log=resolve(root,"journeys.jsonl"),statusLog=resolve(root,"batches.jsonl");
 await writeFile(log,"",{flag:"wx"});await writeFile(statusLog,"",{flag:"wx"});
 assert.deepEqual([...labs].sort(),["collectives","partition","scaling","topology"]);
 const covered=new Set(),screens=[];
 for(const width of widths)for(const theme of themes){
  const key=width+"-"+theme,dir=resolve(root,key);
  const env={...process.env,A170_UI:dir,A170_WIDTH:String(width),A170_THEME:theme};delete env.NODE_TEST_CONTEXT;
  const run=spawnSync(process.execPath,[worker],{env,encoding:"utf8",timeout:310000,maxBuffer:4*1024*1024});
  await writeFile(resolve(root,key+".stdout.log"),run.stdout??"");
  await writeFile(resolve(root,key+".stderr.log"),run.stderr??"");
  await appendFile(statusLog,JSON.stringify({width,theme,status:run.status,signal:run.signal,error:run.error?.message??null})+"\n");
  // Preserve the partial child directory and logs on any failure. Never count it as a pass.
  assert.ifError(run.error);assert.equal(run.signal,null,key);assert.equal(run.status,0,key+" browser worker failed");
  const rows=(await readFile(resolve(dir,"journeys.jsonl"),"utf8")).trim().split("\n").map(JSON.parse);
  assert.deepEqual(rows.map(row=>row.lab).sort(),[...labs].sort(),key);
  const childScreens=JSON.parse(await readFile(resolve(dir,"screenshots.json"),"utf8"));
  const expectedScreens=[];
  if([390,820].includes(width))expectedScreens.push("lesson1-"+width+"-"+theme+".png");
  for(const row of rows){
   assert.equal(row.width,width);assert.equal(row.theme,theme);
   assert.equal(row.keyboard,true);assert.equal(row.touchEmulated,true);assert.equal(row.reducedMotion,true);
   const id=row.lab+":"+width+":"+theme;assert.ok(!covered.has(id),id);covered.add(id);
   assert.deepEqual(row.scenarios.map(s=>s.case),chapters[row.lab].scenarios.map(s=>s.label));
   expectedScreens.push(row.lab+"-worked-"+width+"-"+theme+".png");
   for(const [idx,s] of row.scenarios.entries()){
    const name=row.lab+"-"+idx+"-"+width+"-"+theme+".png";
    assert.equal(s.screenshot,name);expectedScreens.push(name);
    const expectedIntermediate=chapters[row.lab].scenarios[idx].rows().flatMap((_,step)=>chapters[row.lab].scenarios[idx].visual?.(step)?[row.lab+"-"+idx+"-step-"+(step+1)+"-"+width+"-"+theme+".png"]:[]);
    assert.deepEqual(s.intermediate,expectedIntermediate);expectedScreens.push(...expectedIntermediate);
    s.screenshot=key+"/"+name;
   }
  }
  assert.deepEqual([...childScreens].sort(),expectedScreens.sort(),key+" screenshot coverage");
  for(const name of childScreens){assert.ok((await stat(resolve(dir,name))).size>0,name);screens.push(key+"/"+name);}
  for(const row of rows)await appendFile(log,JSON.stringify(row)+"\n");
  t.diagnostic(key+": "+rows.length+" journeys passed");
 }
 assert.equal(covered.size,32);
 assert.equal(screens.length,32+8*Object.values(chapters).reduce((n,c)=>n+c.scenarios.length+c.scenarios.reduce((m,s)=>m+s.rows().filter((_,i)=>s.visual?.(i)).length,0),0)+4);
 await writeFile(resolve(root,"screenshots.json"),JSON.stringify(screens,null,2));
 const checksums=[];for(const name of [...screens,"journeys.jsonl","batches.jsonl",...widths.flatMap(w=>themes.flatMap(t=>[w+"-"+t+".stdout.log",w+"-"+t+".stderr.log"]))])checksums.push(createHash("sha256").update(await readFile(resolve(root,name))).digest("hex")+"  "+name);
 await writeFile(resolve(root,"SHA256SUMS"),checksums.join("\n")+"\n");
});
