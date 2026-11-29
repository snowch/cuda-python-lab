import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
const out=process.argv[2],clean=[],events=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
await mkdir(out,{recursive:true});
try{
  const url=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/coalescing');
  const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  const source=async()=>{
    await id('editor-tools').evaluate(el=>el.open=true);
    const [d]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
    await id('editor-tools').evaluate(el=>el.open=false);
    return readFile(await d.path(),'utf8');
  };
  const replace=async value=>{await editor.press('Control+a');await page.keyboard.insertText(value);await saved();};
  const snap=async(name,anchor)=>{await id(anchor).evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:80});};
  const starter=await source(),edited=starter.replace('    col, row =','    # Shared kernel draft\n    col, row =')+'# Wide host note\n';
  await replace(edited);await id('prediction').fill('Wide case note');await saved();
  await id('case').selectOption('1');await saved();
  const narrow=await source();
  assert.ok(narrow.includes('# Shared kernel draft'));assert.ok(!narrow.includes('# Wide host note'));
  await replace(narrow+'# Narrow host note\n');await id('prediction').fill('Narrow case note');await saved();
  const [d]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);
  const notebook=JSON.parse(await readFile(await d.path(),'utf8'));
  assert.ok(notebook.cells.some(c=>c.cell_type==='code'&&c.source.includes('# Narrow host note')&&c.source.includes('# Shared kernel draft')));
  await id('case').selectOption('0');await saved();assert.equal(await source(),edited);assert.equal(await id('prediction').inputValue(),'Wide case note');
  events.push({sharedKernel:true,caseHostDrafts:true,casePredictions:true,notebookExport:true});

  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='cuda-python-lab-v1')throw new DOMException('Injected storage fault','QuotaExceededError');
      return set.call(this,key,value);
    };
    window.restoreStorage=()=>{Storage.prototype.setItem=set;};
  });
  await id('prediction').fill('My recovery note');
  await id('work-status').filter({hasText:'could not be saved'}).waitFor();
  await snap('failed-save','work-status');
  const [backup]=await Promise.all([page.waitForEvent('download'),id('export-work').click()]);
  const recovery=JSON.parse(await readFile(await backup.path(),'utf8'));
  assert.equal(recovery.tab.caseAnswers.coalescing.wide,'My recovery note');
  await page.evaluate(()=>window.restoreStorage());await id('retry-save').click();await saved();
  await page.reload();await id('prediction').waitFor();assert.equal(await id('prediction').inputValue(),'My recovery note');
  events.push({failureVisible:true,backupContainsPendingNote:true,retryAndReload:true});
  await replace(starter);await id('run').click();
  await id('coalescing-observed').filter({hasText:/matches the independent/}).waitFor({timeout:90000});
  await replace(starter+'\ninvalid Python!\n');
  assert.match(await id('run-status').innerText(),/Previous run/);assert.equal(await id('coalescing-observed').isVisible(),false);
  await id('run').click();await id('run-status').filter({hasText:'Execution stopped with an error.'}).waitFor({timeout:90000});
  assert.match(await id('run-output').innerText(),/SyntaxError/);assert.equal(await id('coalescing-observed').isVisible(),false);
  await snap('failed-run','console-title');
  events.push({actualRun:true,staleInterpretationHidden:true,errorInterpretationHidden:true});
  console.log('Shared kernel, independent hosts and notes, notebook export, failed save backup/retry, previous output and actual syntax error verified.');
}finally{
  await writeFile(join(out,'preservation.json'),JSON.stringify(events,null,2)+'\n');
  for(const close of clean)await close();
}
