import test from 'node:test';
import assert from 'node:assert/strict';
import {launchChromium,serveBuild} from './browser-support.mjs';
test('Staged route isolation reproduces original harness navigation failure',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t);
 for(const reference of [true,false]){
  const page=await browser.newPage({viewport:{width:390,height:850},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
  if(reference){await page.goto(base+'#lesson/first-value');await page.getByRole('textbox',{name:'Python program source'}).waitFor();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);}
  let hits=0; await page.route(base+'stage/**',async route=>{hits++;await route.fulfill({contentType:'text/html',body:'<h1>staged test</h1>'});});
  let result;try{const response=await page.goto(base+'stage/model.html');result={status:response.status(),sw:response.fromServiceWorker()};}catch(error){result={error:String(error)};}
  const record={referenceFirst:reference,routeHandlerHits:hits,...result};console.log(JSON.stringify(record));assert.equal(hits,reference?0:1);if(!reference)assert.equal(result.status,200);await page.close();
 }
});
