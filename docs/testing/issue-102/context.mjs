import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
const [out]=process.argv.slice(2),clean=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
await mkdir(out,{recursive:true});
const url=await serveBuild(t),browser=await launchChromium(t);
const data={commit:JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url))).commit,viewports:[]};
try{
 for(const width of [390,820])for(const theme of ['light','dark']){
   const page=await browser.newPage({viewport:{width,height:width===390?844:1180},colorScheme:theme});
   await page.goto(url+'#course');await page.getByRole('link',{name:/One thread, one element/}).first().waitFor();
   const outline=await page.locator('main').innerText();assert.match(outline,/One thread, one element/);assert.match(outline,/Let each thread do more work/);
   await page.getByRole('link',{name:/One thread, one element/}).first().evaluate(el=>el.scrollIntoView({block:'center'}));
   await page.screenshot({path:join(out,`outline-${width}-${theme}.jpg`),type:'jpeg',quality:82});
   await page.goto(url+'#lesson/vector-add');await page.locator('#map-foundations').waitFor();
   const lesson=await page.locator('main').innerText();assert.doesNotMatch(lesson,/Legacy extension|33-element case|Other guided tasks/);
   const resources=await page.locator('.lesson-resources').innerText();assert.doesNotMatch(resources,/Legacy extension|original 33-element walkthrough/);
   await page.locator('.lesson-next').click();await page.locator('#stride-body').waitFor();
   const following=await page.locator('main').innerText();assert.match(following,/Let each thread do more work/);assert.match(following,/stride/i);
   await page.locator('#stride-body').evaluate(el=>el.scrollIntoView({block:'start'}));
   await page.screenshot({path:join(out,`next-${width}-${theme}.jpg`),type:'jpeg',quality:82});
   data.viewports.push({width,theme,outline,lesson,resources,following});await page.close();
 }
}finally{await writeFile(join(out,'context.json'),JSON.stringify(data,null,2)+'\n');for(const f of clean)await f();}
