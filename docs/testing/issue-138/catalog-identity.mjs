import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [oldPath,newPath]=process.argv.slice(2).map(p=>resolve(p));
const [old,current]=await Promise.all([oldPath,newPath].map(p=>import(pathToFileURL(p))));
const records=Object.entries(old.masteryLessons).map(([slug,lesson])=>{
 assert.deepEqual(current.masteryLessons[slug],lesson,slug);
 return {slug,unchangedCases:lesson.cases.map(f=>f.id)};
});
assert.deepEqual(current.masteryModule.lessons,[...old.masteryModule.lessons,'mastery-hierarchical-reduction','mastery-stable-compaction']);
const sha=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
console.log(JSON.stringify({oldCatalogSha256:await sha(oldPath),currentCatalogSha256:await sha(newPath),records,unchangedCaseCount:records.reduce((n,r)=>n+r.unchangedCases.length,0),active:current.masteryModule.lessons},null,2));
