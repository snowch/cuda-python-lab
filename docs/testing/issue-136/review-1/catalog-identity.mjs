import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const paths=process.argv.slice(2).map(p=>resolve(p));
assert.equal(paths.length,2);
const [before,after]=await Promise.all(paths.map(p=>import(pathToFileURL(p))));
const sha=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
assert.deepEqual(after.masteryModule,before.masteryModule);
assert.deepEqual(Object.keys(after.masteryLessons),Object.keys(before.masteryLessons));
const records=[];
for(const [slug,old] of Object.entries(before.masteryLessons)){
  const {cases:oldFixtures,...oldMeta}=old;
  const {cases:newFixtures,...newMeta}=after.masteryLessons[slug];
  assert.deepEqual(newMeta,oldMeta,slug);
  const oldIds=oldFixtures.map(f=>f.id),newIds=newFixtures.map(f=>f.id);
  assert.equal(new Set(oldIds).size,oldIds.length);
  assert.equal(new Set(newIds).size,newIds.length);
  assert.deepEqual([...newIds].sort(),[...oldIds].sort());
  for(const f of oldFixtures)assert.deepEqual(newFixtures.find(g=>g.id===f.id),f,slug+'/'+f.id);
  if(slug==='mastery-block-choice'){
    assert.deepEqual(newIds,['worked-32','compare-64','omit-final-block','held-out-129']);
  }else assert.deepEqual(newIds,oldIds);
  records.push({slug,before:oldIds,after:newIds,identicalCaseObjects:oldIds.length});
}
console.log(JSON.stringify({beforeSha256:await sha(paths[0]),afterSha256:await sha(paths[1]),records},null,2));
