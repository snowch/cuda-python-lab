import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {serveBuild,launchChromium} from './browser-support.mjs';
test('capture verified prior outline for visual comparison',async t=>{
 const base=await serveBuild(t,{directory:pathToFileURL(process.env.CUDA172_PUBLISHED_DIST+'/')});
 const browser=await launchChromium(t);
 for(const width of [390,820])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme});
  await page.goto(base+'#course');
  await page.locator('#mastery-outline-jump').waitFor();
  assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),'73a90fbe9e24f78d60de0d48fad2310deaa8c8e27af9c12406613b7b48c8ef29');
  await page.screenshot({path:process.env.CUDA172_EVIDENCE+'/before-'+width+'-'+theme+'.jpg',type:'jpeg',quality:82});
  await page.close();
 }
});
