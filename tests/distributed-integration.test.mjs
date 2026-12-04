import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {distributedLessons,distributedModule} from "../dist/mastery-catalog.mjs";
import {chapters,routes} from "../src/distributed-model.mjs";
import {admitMastery} from "../src/mastery.mjs";
test("Distributed catalog and offline manifest retain models and calculated-only capability",async()=>{
 const starters=JSON.parse(await readFile(new URL("../dist/starters.json",import.meta.url),"utf8"));
 const release=JSON.parse(await readFile(new URL("../dist/release.json",import.meta.url),"utf8"));
 assert.deepEqual(distributedModule.lessons,Object.values(routes));
 for(const [lab,c] of Object.entries(chapters)){
  const slug=routes[lab],lesson=distributedLessons[slug];
  assert.equal(lesson.title,c.title);assert.deepEqual(lesson.prerequisites,c.prerequisite);
  assert.ok(lesson.conceptual);assert.ok(!Object.hasOwn(starters,slug));
  for(const f of lesson.cases)assert.match(admitMastery(slug,f,"anything").error,/calculated-only/);
 }
 for(const name of ["chapters","partition","topology","collectives","scaling","numeric-answer"]){
  assert.ok(release.files.some(f=>f.path==="distributed-stage/"+name+".mjs"));
  assert.deepEqual(await readFile(new URL("../dist/distributed-stage/"+name+".mjs",import.meta.url)),await readFile(new URL("../docs/curriculum-expansion/distributed-batch-10/"+name+".mjs",import.meta.url)));
 }
});
