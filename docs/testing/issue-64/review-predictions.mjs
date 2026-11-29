import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
import {lessons} from '../../../src/course.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';
import {variant} from '../../../src/guided-experiments.mjs';

const out=process.argv[2],clean=[],checks=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
await mkdir(out,{recursive:true});
try{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/coalescing');
  const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
  const snap=async(name,loc)=>{await loc.evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:84});};
  const kernel=await readFile(new URL('../../../src/kernels/coalescing.py',import.meta.url),'utf8');
  const exportNotebook=async()=>{
    const [d]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);
    return JSON.parse(await readFile(await d.path(),'utf8'));
  };
  for(const [index,fixture] of lessons.coalescing.cases.entries()){
    await id('case').selectOption(String(index));
    await page.setViewportSize(index?{width:820,height:1180}:{width:390,height:844});
    await page.emulateMedia({colorScheme:index?'dark':'light',reducedMotion:'reduce'});
    const starter=standaloneProgram(kernel,fixture), expected=index?'out[12, 4] = 65':'out[7, 1] = 40';
    const predictedIndex=index?'[4, 12]':'[1, 7]';
    for(const kind of ['starter','slice','custom']){
      const source=kind==='starter'?starter:kind==='slice'?variant(starter,['column']):starter+'# Learner comment\n';
      await editor.press('Control+a');await page.keyboard.insertText(source);
      const prompt=await id('prediction-prompt').innerText();
      if(kind==='custom')assert.match(prompt,/edited program.*current source/);
      else assert.ok(prompt.includes(predictedIndex)&&prompt.includes('printed output'));
      assert.equal(prompt.includes('additional slice'),kind==='slice');
      const book=await exportNotebook();
      assert.ok(book.cells[0].source.includes(prompt));
      assert.match(book.cells[0].source,/printed values do not measure memory sectors/);
      await id('prediction').fill(kind==='custom'?'My edited program still prints the transpose.':expected+(kind==='slice'?'; extra slice 1 through 8.':'.'));
      await snap(fixture.id+'-'+kind+'-prediction',id('prediction-prompt'));
      let observation=null;
      if(kind==='custom'){
        assert.equal(await id('coalescing-observed').isVisible(),false);
        assert.match(await id('sector-case').innerText(),/Fixed starter model/);
      }else{
        await id('run').click();
        await id('coalescing-observed').filter({hasText:expected}).waitFor({timeout:90000});
        observation=await id('coalescing-observed').innerText();
        assert.match(observation,/Console verifies values, not the modeled sector counts/);
        if(kind==='slice')assert.match(observation,/additional slice prints 1 through 8/);
        await snap(fixture.id+'-'+kind+'-console',id('console-title'));
      }
      checks.push({case:fixture.id,kind,prompt,notebookPrompt:book.cells[0].source.split('\n').find(line=>line.includes(prompt)),observation});
    }
  }
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:'light'});
  await snap('coalescing-definition',id('linear-count').locator('xpath=preceding::h2[1]'));
  console.log('Both starter and edited output probes verified in actual Console; custom prompts and all six actual notebook exports match the current editor.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'predictions.json'),JSON.stringify({commit:release.commit,checks},null,2)+'\n');
  for(const f of clean)await f();
}
