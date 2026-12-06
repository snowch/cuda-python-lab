import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {measureCompactFlow} from './compact-experiment-support.mjs';
import {masteryLessons} from '../dist/mastery-catalog.mjs';
import {reductionRoute,compactionRoute} from '../src/mastery-cooperative.mjs';

const evidence=process.env.CUDA138_LAYOUT_EVIDENCE;
const routes=[reductionRoute,compactionRoute];
const capture=async(page,name)=>{if(evidence){await mkdir(evidence,{recursive:true});await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:80});}};
const saved=page=>page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
const position=async(page)=>page.evaluate(()=>{
  const box=id=>{const b=document.getElementById(id).getBoundingClientRect();return {top:b.top+scrollY,bottom:b.bottom+scrollY,viewportTop:b.top,viewportBottom:b.bottom};};
  return {heading:box('guided-title'),jump:box('mastery-task-jump'),task:box('task-action'),constraints:box('mastery-constraints'),height:innerHeight,scrollY,focus:document.activeElement?.id};
});

// The canonical responsive lesson journey is covered in practice-review.test.mjs.
