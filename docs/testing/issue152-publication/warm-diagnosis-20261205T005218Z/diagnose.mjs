import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {serveBuild,launchChromium} from '/workspace/cuda-python-lab/tests/browser-support.mjs';
import {out,priorId,editor,waitRelease,editedSource,exportBook,saved} from './common.mjs';
test('Diagnose prior-release close-event/editor focus crossing', {timeout:120000},async t=>{
 const original=new URL('./replay/prior/',import.meta.url);
 const base=await serveBuild(t,{prefix:'/cuda-python-lab/',directory:()=>original}),browser=await launchChromium(t);
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),loc=n=>page.locator('#'+n),errors=[]; page.on('pageerror',e=>errors.push(e.message));
 const snapshot=async label=>{const state=await page.evaluate(async()=>{
   const record=await new Promise((resolve,reject)=>{const q=indexedDB.open('cuda-python-lab-work',1);q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result,tx=db.transaction('work'),get=tx.objectStore('work').get('current');tx.oncomplete=()=>{db.close();resolve(get.result??null);};tx.onerror=()=>{db.close();reject(tx.error);};};});
   return {workStatus:document.querySelector('#work-status')?.innerText,editorValue:document.querySelector('.cm-editor .cm-content')?.innerText,activeElement:document.activeElement?.outerHTML.slice(0,200),dialog:{open:document.querySelector('#app-status-dialog')?.open,modal:document.querySelector('#app-status-dialog')?.matches(':modal')},mirror:localStorage.getItem('cuda-python-lab-v1'),checkpoint:record,focusTrace:window.focusTrace};
 }); console.log(JSON.stringify({label,...state,errors}));await writeFile(out+label+'.json',JSON.stringify({label,...state,errors},null,2));await page.screenshot({path:out+label+'.jpg',type:'jpeg',quality:78});return state;};
 try{
 await page.goto(base+'?download=1#lesson/first-value');await editor(page).waitFor();await waitRelease(page,priorId);
 await loc('app-status-dialog').waitFor({state:'visible'});await loc('app-status-close').click();
 await loc('app-status-open').click();await loc('download-update').filter({hasText:'Save offline copy'}).click();
 await loc('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});
 // Trace focus and close after the application's already-registered close handler.
 await page.evaluate(()=>{window.focusTrace=[];const event=(name,el)=>window.focusTrace.push({event:name,time:performance.now(),element:el?.id||el?.getAttribute('aria-label')||el?.tagName,active:document.activeElement?.id||document.activeElement?.getAttribute('aria-label')||document.activeElement?.tagName});
 document.addEventListener('focusin',e=>event('focusin',e.target)); document.querySelector('#app-status-dialog').addEventListener('close',e=>event('close-handled',e.target));});
 await loc('app-status-close').click();await loc('app-status-dialog').waitFor({state:'hidden'});
 await editor(page).focus();
 try{await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Python program source',undefined,{timeout:2000});}
 catch(e){console.log('ORIGINAL FOCUS WAIT FAILED',e.message);}
 const after=await snapshot('original-focus-attempt');
 await page.waitForFunction(()=>window.focusTrace.some(x=>x.event==='close-handled'));
 const close=after.focusTrace.find(x=>x.event==='close-handled')??await page.evaluate(()=>window.focusTrace.find(x=>x.event==='close-handled'));
 assert.equal(close.active,'app-status-open');
 // Ordinary learner action only after application's close event; no app state injection.
 await editor(page).focus();await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Python program source');
 await editor(page).press('Control+a');
 assert.ok(await editor(page).evaluate(e=>document.activeElement===e));
 await page.keyboard.insertText(editedSource);await saved(page);
 const book=await exportBook(page);assert.equal(book.book.cells[4].source,'%%experiment first-value one exported\n'+editedSource);
 await snapshot('after-saved-edit');assert.deepEqual(errors,[]);
 console.log('PASS exact prior real source edit/export; close event completed before focus');
 }finally{await context.close();}
});
