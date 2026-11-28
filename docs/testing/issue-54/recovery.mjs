import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serveBuild,launchChromium} from '../../../tests/browser-support.mjs';
const done=[], t={after:f=>done.unshift(f),diagnostic:console.log};
const [baseline, revised, out] = process.argv.slice(2);
await mkdir(out,{recursive:true});
try{
 const base=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')});
 const next=await serveBuild(t,{directory:pathToFileURL(resolve(revised)+'/')});
 const browser=await launchChromium(t);
 const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}});
 for(const [width,height] of [[390,844],[820,1180],[1440,960]])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height});
  await page.emulateMedia({colorScheme:theme});
  await page.goto(base+'#lesson/first-value');
  await page.locator('#trace-title').waitFor();
  await page.screenshot({path:out+'/old-'+width+'-'+theme+'.jpg',fullPage:true,type:'jpeg',quality:75});
 }
 await page.setViewportSize({width:390,height:844});
 await page.goto(next);
 await page.getByRole('link',{name:'Start the first lab',exact:true}).click();
 const editor=page.getByRole('textbox',{name:'Python program source'});
 await editor.waitFor();
 await page.evaluate(()=>{
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(item,value){
   if(item==='cuda-python-lab-v1')throw new DOMException('Injected failed save','QuotaExceededError');
   return set.call(this,item,value);
  };
  window.enableWrites=()=>{Storage.prototype.setItem=set;};
 });
 const source=await readFile(out+'/programs/hostPrint.py','utf8');
 await editor.press('Control+a');await page.keyboard.insertText(source);
 await page.locator('#prediction').fill('Keep this note when disk storage is full.');
 await page.locator('#work-status').filter({hasText:'could not be saved'}).waitFor();
 const warning=await page.locator('#work-status').textContent();
 await page.locator('#work-recovery-link').click();
 assert.equal(await page.locator(':focus').getAttribute('id'),'work-status');
 await page.locator('#work-status').evaluate(e=>e.scrollIntoView({block:'center'}));
 await page.screenshot({path:out+'/phone-save-recovery.jpg',type:'jpeg',quality:80});
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export-work').click()]);
 const backup=JSON.parse(await readFile(await download.path(),'utf8'));
 assert.equal(backup.tab.programs['first-value'][0],source);
 assert.equal(backup.tab.caseAnswers['first-value'].one,'Keep this note when disk storage is full.');
 await page.evaluate(()=>enableWrites());
 await page.locator('#retry-save').click();
 await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
 await page.reload();
 assert.match(await page.locator('#prediction-prompt').textContent(),/kernel stores 73/);
 assert.equal(await page.locator('#prediction').inputValue(),'Keep this note when disk storage is full.');
 const [notebook]=await Promise.all([page.waitForEvent('download'),page.locator('#download-notebook').click()]);
 const content=JSON.parse(await readFile(await notebook.path(),'utf8'));
 assert.ok(content.cells.some(c=>c.source==='%%experiment first-value one exported\n'+source));
 await page.getByRole('link',{name:/Next lesson.*One thread, one element/}).click();
 await page.getByRole('heading',{name:'One thread, one element',exact:true}).waitFor();
 await writeFile(out+'/recovery.json',JSON.stringify({warning,recoveryFocus:'work-status',backupContainsExactCodeAndNote:true,reopenedExactNote:true,notebookContainsExactCode:true,navigation:'Course → First value → One thread, one element'},null,2)+'\n');
}finally{for(const f of done)await f();}
