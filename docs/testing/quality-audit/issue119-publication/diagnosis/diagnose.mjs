import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {serveBuild,launchChromium} from '/workspace/cuda-python-lab/tests/browser-support.mjs';
import {out,priorId,editor,waitRelease,editedSource} from './common.mjs';
test('Diagnose actual prior editor save timing on exact retained release', {timeout:120000},async t=>{
 const original=new URL('./replay/prior/',import.meta.url);const base=await serveBuild(t,{prefix:'/cuda-python-lab/',directory:()=>original}),browser=await launchChromium(t);
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),loc=n=>page.locator('#'+n),errors=[]; page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});
 const snapshot=async label=>{const state=await page.evaluate(async()=>{
   const snap=await new Promise((resolve,reject)=>{const q=indexedDB.open('cuda-python-lab-work',1);q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result,tx=db.transaction('work'),get=tx.objectStore('work').get('current');tx.oncomplete=()=>{db.close();resolve(get.result??null);};tx.onerror=()=>{db.close();reject(tx.error);}};});
   return {workStatus:document.querySelector('#work-status')?.innerText,editorValue:document.querySelector('.cm-editor .cm-content')?.innerText,activeElement:document.activeElement?.outerHTML.slice(0,200),dialog:{open:document.querySelector('#app-status-dialog')?.open,modal:document.querySelector('#app-status-dialog')?.matches(':modal')},mirror:localStorage.getItem('cuda-python-lab-v1'),checkpoint:snap};
 }); console.log(JSON.stringify({label,...state,errors}));await writeFile(out+label+'.json',JSON.stringify({label,...state,errors},null,2));await page.screenshot({path:out+label+'.jpg',type:'jpeg',quality:78});return state;};
 try{
 await page.goto(base+'?download=1#lesson/first-value');await editor(page).waitFor();await waitRelease(page,priorId);
 await loc('app-status-dialog').waitFor({state:'visible'});await loc('app-status-close').click();
 await loc('app-status-open').click();await loc('download-update').filter({hasText:'Save offline copy'}).click();
 await loc('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await loc('app-status-close').click();
 await snapshot('before-edit'); await editor(page).press('Control+a');await snapshot('after-select');await page.keyboard.insertText(editedSource);await snapshot('after-insert');
 try{await loc('work-status').filter({hasText:'Learner work saved'}).waitFor({timeout:4000});}catch(e){console.log('save wait timed out',e.message);}await snapshot('after-wait');
 }finally{await context.close();}
});
