import test from "node:test";
import assert from "node:assert/strict";
import {mkdir,readFile} from "node:fs/promises";
import {courseStructure,courseProgress} from "../src/course-structure.mjs";
import {modules,lessons} from "../src/course.mjs";
import * as catalog from "../dist/mastery-catalog.mjs";
import {serveBuild,launchChromium} from "./browser-support.mjs";
const groups=["mastery","architecture","performance","ai","advanced","inference","jetson","distributed"];
const all={...lessons,...Object.assign({},...groups.map(g=>catalog[g+"Lessons"]))};
const {parts,order}=courseStructure([...modules,...groups.map(g=>catalog[g+"Module"])],all);
const expected=`first-value first-launch vector-add grid-stride transfers coalescing divergence reduction histogram scan tiled-transpose matmul softmax gather stencil precision sync-debug fusion mastery-rectangular mastery-adversarial mastery-volume mastery-scatter mastery-block-choice mastery-hierarchical-reduction mastery-stable-compaction
mastery-warp-eligibility mastery-cache-reuse mastery-mixed-precision mastery-registers mastery-primitives mastery-streams mastery-benchmark mastery-roofline
mastery-mma mastery-gemm mastery-attention mastery-kv-cache mastery-routing mastery-instruction-dependencies mastery-atomic-ordering mastery-buffer-lifetimes mastery-graph-replay mastery-quantisation mastery-inference-accounting mastery-moe-execution mastery-inference-capstone
jetson-memory jetson-power jetson-edge-inference jetson-capstone
distributed-partition distributed-topology distributed-collectives distributed-scaling`.trim().split(/\s+/);
test("canonical part hierarchy retains all 54 identities and backward prerequisites",async()=>{
 assert.deepEqual(order,expected);
 assert.deepEqual(parts.map(p=>p.lessons.length),[25,8,13,4,4]);
 assert.equal(order.reduce((n,s)=>n+(all[s].prerequisites?.length??0),0),109);
 const manifest=JSON.parse(await readFile(new URL("../dist/release.json",import.meta.url)));
 assert.ok(manifest.files.some(f=>f.path==="course-structure.mjs"));
 assert.deepEqual(courseProgress(order,{}),{count:0,next:order[0],label:"Start learning"});
 assert.deepEqual(courseProgress(order,{[order[0]]:true,[order[2]]:true}),{count:2,next:order[1],label:"Continue learning"});
 assert.deepEqual(courseProgress(order,Object.fromEntries(order.map(x=>[x,true]))),{count:54,next:undefined,label:"Review contents"});
});
const evidence=process.env.CUDA172_EVIDENCE;
test("five-part outline and drawer: all routes, focus, touch, responsive layout and progression", {timeout:240000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t);
 if(evidence)await mkdir(evidence,{recursive:true});
 for(const width of [320,390,820,1440])for(const theme of ["light","dark"]){
  const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true});
  await page.goto(base+"#course");
  await page.locator("#course-start-action").waitFor();
  assert.equal(await page.locator("#course-start-action").innerText(),"Start learning");
  const links=page.locator(".course-parts a");
  assert.equal(await links.count(),5);
  assert.ok(await links.evaluateAll(nodes=>nodes.every(a=>Boolean(document.getElementById(a.hash.slice("#course/".length))))));
  assert.deepEqual(await page.locator(".course-module a[data-progress-lesson]").evaluateAll(a=>a.map(x=>x.dataset.progressLesson)),expected);
  assert.deepEqual(await page.locator(".course-part h2 .section-count").allTextContents(),["25 lessons","8 lessons","13 lessons","4 lessons","4 lessons"]);
  assert.equal(await page.locator(".course-module h3").count(),13);
  assert.ok(await page.evaluate(()=>{const ids=[...document.querySelectorAll("[id]")].map(e=>e.id);return ids.length===new Set(ids).size;}));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const link of await links.all())assert.ok((await link.boundingBox()).height>=44);
  if(evidence)await page.screenshot({path:evidence+"/outline-"+width+"-"+theme+".jpg",type:"jpeg",quality:82});
  await links.nth(2).tap();
  await page.waitForFunction(()=>document.activeElement?.id==="part-advanced-ai-title");
  await page.locator("#course-nav > summary").tap();
  await page.locator("#course-part-links").waitFor();
  assert.deepEqual(await page.locator("#lesson-nav .lesson-link").evaluateAll(a=>a.map(x=>x.hash.slice(8))),expected);
  assert.ok(await page.locator("#course-part-links a").evaluateAll(nodes=>nodes.every(a=>Boolean(document.getElementById(a.dataset.contentsTarget)))));
  const jump=page.locator("#part-embedded-contents-jump");
  await jump.focus();await jump.press("Enter");await page.waitForFunction(()=>document.activeElement?.id==="contents-part-embedded-title");
  if(evidence)await page.screenshot({path:evidence+"/drawer-"+width+"-"+theme+".jpg",type:"jpeg",quality:82});
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#course-nav > summary").evaluate(e=>e===document.activeElement),true);
  await page.close();
 }
 const page=await browser.newPage();
 await page.goto(base+"#lesson/first-value");await page.locator("#complete").waitFor();
 await page.locator("#complete").check();
 await page.locator("#completion-note").filter({hasText:"Progress saved in this browser."}).waitFor();
 await page.goto(base+"#lesson/grid-stride");await page.locator("#complete").check();
 await page.locator("#completion-note").filter({hasText:"Progress saved in this browser."}).waitFor();
 await page.goto(base+"#course");await page.locator("#course-start-action").waitFor();
 assert.equal(await page.locator("#course-start-action").innerText(),"Continue learning");
 assert.equal(await page.locator("#course-start-action").getAttribute("href"),"#lesson/first-launch");
 for(const index of [24,32,45,49,53]){
  await page.goto(base+"#lesson/"+order[index]);
  await page.waitForFunction(title=>document.querySelector("h1")?.textContent===title,all[order[index]].title);
  assert.equal(await page.locator(".lesson-next").getAttribute("href"),index===53?"#course":"#lesson/"+order[index+1]);
  await page.locator(".lesson-next").click();
  if(index<53){await page.waitForFunction(title=>document.querySelector("h1")?.textContent===title,all[order[index+1]].title);assert.equal(await page.locator(".lesson-card").first().getAttribute("href"),"#lesson/"+order[index]);}
  else await page.locator(".course-modules").waitFor();
  await page.goBack();await page.waitForFunction(title=>document.querySelector("h1")?.textContent===title,all[order[index]].title);
 }
 // Seed remaining completion using the existing transactional learner-work API,
 // then reload and verify the real persisted all-complete outline action.
 await page.evaluate(async order=>{
   const release=document.querySelector('meta[name="gpu-release"]').content;
   const {openLearnerWork}=await import(new URL('releases/'+release+'/learner-work.mjs',location.href));
   const work=openLearnerWork(()=>{});await work.load();
   for(const slug of order)work.change(['completed',slug],true);
   do{await work.flush();}while(work.saving||work.dirty);
   if(work.error)throw Error(work.error);
 },expected);
 await page.goto(base+"#course");await page.reload();await page.locator("#course-start-action").waitFor();
 assert.equal(await page.locator("#course-start-action").innerText(),"Review contents");
 assert.match(await page.locator("#course-start-progress").innerText(),/54 of 54/);
 await page.locator("#course-start-action").click();await page.waitForFunction(()=>document.activeElement?.id==="course-lessons-title");
 await page.close();
});
test("200% reflow of course outline and navigation (Chromium CSS zoom)",async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t);
 for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width:820,height:900},colorScheme:theme,hasTouch:true});
  await page.goto(base+"#course");await page.locator("#course-start-action").waitFor();
  await page.evaluate(()=>document.documentElement.style.zoom='2');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  await page.locator("#course-nav > summary").press('Enter');
  await page.locator("#part-advanced-ai-contents-jump").waitFor({state:'visible'});
  await page.locator("#part-advanced-ai-contents-jump").focus();
  await page.keyboard.press("Enter");await page.waitForFunction(()=>document.activeElement?.id==="contents-part-advanced-ai-title");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  if(evidence)await page.screenshot({path:evidence+"/zoom-"+theme+".jpg",type:"jpeg",quality:82});
  await page.close();
 }
});
