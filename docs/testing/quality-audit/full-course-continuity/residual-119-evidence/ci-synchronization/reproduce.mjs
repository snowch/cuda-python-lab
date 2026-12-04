import test from 'node:test';
import assert from 'node:assert/strict';
import {serveBuild,launchChromium,holdTransaction} from '/workspace/impl-quality/tests/browser-support.mjs';
const slug='mastery-graph-replay',note='Persisted explanation or program prediction '+slug,caseId='model-5';
const checkpoint=page=>page.evaluate(()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('cuda-python-lab-work',1);
  req.onerror=()=>reject(req.error);req.onsuccess=()=>{
    const db=req.result,tx=db.transaction('work'),get=tx.objectStore('work').get('current');
    tx.oncomplete=()=>{db.close();resolve(get.result)};tx.onerror=()=>{db.close();reject(tx.error)};
  };
}));
const mirror=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')));
const record=async(page,phase,db=true)=>{
  const m=await mirror(page),d=db?await checkpoint(page):undefined;
  const observed={phase,visibleNote:await page.locator('#prediction').inputValue(),selected:await page.locator('[aria-label="Model case"] [aria-pressed="true"]').innerText(),status:await page.locator('#work-status').innerText(),mirror:{revision:m.workRevision,case:m.cases[slug],note:m.caseAnswers[slug][caseId]},checkpoint:d?{revision:d.workRevision,case:d.cases[slug],note:d.caseAnswers[slug][caseId]}:null};
  console.log(JSON.stringify(observed));return observed;
};
test('force pending case selection at immediate reload while independently saved note stays durable',async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light'});
  const page=await context.newPage(),locker=await context.newPage();
  const model=page.locator('#architecture-model'),choices=model.getByRole('group',{name:'Model case'}),input=model.locator('input[type="text"]');
  const ready=()=>page.getByRole('heading',{name:'Separate graph submission cost from device work',exact:true}).waitFor();
  const saved=()=>page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
  try{
    await locker.goto(base+'#course');await locker.getByRole('heading',{name:'CUDA Python Lab',exact:true}).waitFor();
    await page.goto(base+'#lesson/'+slug);await ready();await choices.getByRole('button',{name:'Held out',exact:true}).tap();
    await page.locator('#prediction').fill(note);await saved();
    let x=await record(page,'independent note committed');assert.equal(x.checkpoint.note,note);assert.equal(x.checkpoint.case,5);
    await choices.getByRole('button',{name:'Four repeats',exact:true}).tap();await saved();
    x=await record(page,'first case committed');assert.equal(x.checkpoint.case,0);assert.equal(x.visibleNote,'');
    await holdTransaction(locker);
    await choices.getByRole('button',{name:'Held out',exact:true}).tap();await input.fill('Transient again');
    await page.locator('#work-status').filter({hasText:'Saving learner work'}).waitFor();
    x=await record(page,'final selection pending, note visible from memory',false);assert.equal(x.visibleNote,note);assert.equal(x.mirror.case,0);assert.equal(x.mirror.note,note);
    // Intentionally reload before confirmed case save, accept the real unsaved warning.
    page.on('dialog',async dialog=>{console.log(JSON.stringify({phase:'beforeunload',type:dialog.type()}));await dialog.accept();});
    await page.reload({waitUntil:'commit'});
    await locker.evaluate(()=>window.releaseSaveLock());
    await ready();
    x=await record(page,'reloaded previous committed case');assert.equal(x.checkpoint.case,0);assert.equal(x.checkpoint.note,note);assert.equal(x.visibleNote,'');
    await choices.getByRole('button',{name:'Held out',exact:true}).tap();await saved();
    x=await record(page,'reselect independent reveals saved note');assert.equal(x.checkpoint.case,5);assert.equal(x.visibleNote,note);assert.equal(await input.inputValue(),'');
  }finally{await context.close();}
});
