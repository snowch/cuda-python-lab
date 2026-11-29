import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {holdTransaction,launchChromium,serveBuild} from '../../../../tests/browser-support.mjs';

const [baseline,corrected,out]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const cleanup=[], observations=[], t={after:fn=>cleanup.unshift(fn),diagnostic:console.log};
const key='cuda-python-lab-v1';
const journal='preservation-diagnostic';
const editor=page=>page.getByRole('textbox',{name:'Python program source'});
const answer=page=>page.locator('#prediction');
const saved=page=>page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();

async function setup(browser,url){
  const context=await browser.newContext({viewport:{width:390,height:850}});
  await context.addInitScript(({key,journal})=>{
    localStorage.setItem('cuda-python-lab:code-runner-intro:3','1');
    const record=(phase,event)=>{
      const saved=JSON.parse(localStorage.getItem(key) ?? '{}');
      const events=JSON.parse(sessionStorage.getItem(journal) ?? '[]');
      events.push({phase,status:document.querySelector('#work-status')?.textContent ?? '',
        value:document.querySelector('#prediction')?.value ?? '',
        mirror:saved.caseAnswers?.['first-value']?.one ?? '',revision:saved.workRevision ?? null,
        prevented:event?.defaultPrevented ?? null,activation:navigator.userActivation.hasBeenActive});
      sessionStorage.setItem(journal,JSON.stringify(events));
    };
    let previousObserver;
    document.addEventListener('input',event=>{
      if(event.target.id!=='prediction')return;
      record('input');
      // The input event has bubbled past the app's handler. Register after
      // the app's pending-save guard to observe whether it cancels unload.
      if(previousObserver)window.removeEventListener('beforeunload',previousObserver);
      previousObserver=e=>record('beforeunload',e);
      window.addEventListener('beforeunload',previousObserver,{once:true});
    });
  },{key,journal});
  const page=await context.newPage();
  const cdp=await context.newCDPSession(page);
  await cdp.send('Page.enable');
  const dialogs=[];
  cdp.on('Page.javascriptDialogOpening',event=>dialogs.push({event:'opened',type:event.type}));
  cdp.on('Page.javascriptDialogClosed',event=>dialogs.push({event:'closed',accepted:event.result}));
  const id=name=>page.locator('#'+name);
  await page.goto(url+'?download=1#lesson/first-value');
  await editor(page).waitFor();
  await id('app-status-dialog').waitFor({state:'visible'});
  await id('app-status-close').click();
  await id('app-status-open').click();
  await id('download-update').filter({hasText:'Save offline copy'}).click();
  await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});
  await id('app-status-close').click();
  return {context,page,dialogs};
}

async function state(page){
  return page.evaluate(async({key,journal})=>{
    const mirror=JSON.parse(localStorage.getItem(key) ?? '{}');
    // While a forced transaction is held, a read from IndexedDB would wait
    // for it to finish. The journal and mirror report the synchronous state.
    return {value:document.querySelector('#prediction')?.value,
      status:document.querySelector('#work-status')?.textContent,
      mirror:mirror.caseAnswers?.['first-value']?.one ?? '',revision:mirror.workRevision ?? null,
      journal:JSON.parse(sessionStorage.getItem(journal) ?? '[]')};
  },{key,journal});
}
async function confirmedRecord(page){
  return page.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('cuda-python-lab-work',1);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      const read=db.transaction('work').objectStore('work').get('current');
      read.onsuccess=()=>{const data=read.result;db.close();resolve({revision:data?.workRevision,value:data?.caseAnswers?.['first-value']?.one ?? ''});};
      read.onerror=()=>{db.close();reject(read.error);};
    };
  }));
}
try {
  const browser=await launchChromium(t);
  for(const [label,path] of [['merged-57',baseline],['pr-61',corrected]]){
    const manifest=JSON.parse(await readFile(join(path,'release.json'),'utf8'));
    const url=await serveBuild(t,{directory:pathToFileURL(resolve(path)+'/'),prefix:'/cuda-python-lab/'});
    for(const mode of ['natural-immediate','forced-automation-reload','protected-pending']){
      const {context,page,dialogs}=await setup(browser,url);
      try {
        const record={label,mode,browser:browser.version(),commit:manifest.commit};
        if(mode==='natural-immediate'){
          // The exact order of the old test, including the lack of a save wait.
          await answer(page).fill('Saved before flight');
          await context.setOffline(true);
          await page.reload({timeout:10000});
          await editor(page).waitFor();
          record.after=await state(page);
          record.confirmedAfter=await confirmedRecord(page);
        }else{
          const initial='Previously confirmed prediction';
          const pending='Pending prediction before reload';
          await answer(page).fill(initial);await saved(page);
          record.confirmedBefore=await confirmedRecord(page);
          assert.equal(record.confirmedBefore.value,initial);
          await holdTransaction(page);
          await answer(page).click();await answer(page).fill(pending);
          await page.locator('#work-status').filter({hasText:'Saving learner work'}).waitFor();
          record.before=await state(page);
          assert.equal(record.before.value,pending);
          assert.equal(record.before.mirror,initial);
          await context.setOffline(true);
          if(mode==='forced-automation-reload'){
            await page.reload({timeout:10000});
            await editor(page).waitFor();
            record.after=await state(page);
            record.confirmedAfter=await confirmedRecord(page);
          }else{
            const warning=page.waitForEvent('dialog',{timeout:10000});
            await page.evaluate(()=>setTimeout(()=>location.reload(),0));
            const dialog=await warning;
            assert.equal(dialog.type(),'beforeunload');
            record.userDecision='dismiss';
            await dialog.dismiss();
            record.afterDismiss=await state(page);
            assert.equal(record.afterDismiss.value,pending);
            assert.match(record.afterDismiss.status,/Saving learner work/);
            await page.evaluate(()=>window.releaseSaveLock());
            await saved(page);
            record.confirmedAfterRecovery=await confirmedRecord(page);
            assert.equal(record.confirmedAfterRecovery.value,pending);
            await page.reload();await editor(page).waitFor();
            record.after=await state(page);
            record.confirmedAfter=await confirmedRecord(page);
            assert.equal(record.after.value,pending);
            assert.equal(record.confirmedAfter.value,pending);
          }
        }
        record.dialogs=dialogs;
        observations.push(record);
        console.log(JSON.stringify(record));
      }finally{await context.close();}
    }
  }
} finally {
  await writeFile(join(out,'diagnostic.json'),JSON.stringify(observations,null,2)+'\n');
  for(const close of cleanup)await close();
}
