// Run from repository root against the exact built release and archived runs.
// Reopen and download each distinct actual submitted source. Does not rerun CUDA;
// hashes link these exports to the actual run records and their original run IDs.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const {serveBuild,launchChromium}=await import(pathToFileURL(resolve('tests/browser-support.mjs')));
const {masteryLessons}=await import(pathToFileURL(resolve('dist/mastery-catalog.mjs')));
const directory=process.env.CUDA134_EVIDENCE;
if(!directory)throw Error('CUDA134_EVIDENCE required');
const release=JSON.parse(await readFile('dist/release.json','utf8'));
const records=JSON.parse(await readFile(join(directory,'runs.json'),'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex');
const hooks=[], t={after:f=>hooks.push(f),diagnostic:console.log};
const base=await serveBuild(t),browser=await launchChromium(t);
await mkdir(join(directory,'all-current-exports'),{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:390,height:900}});
  const seen=new Set(),replay=[];
  for(const row of records){
    const {slug,fixture,sha256,result}=row;
    assert.equal(hash(result.source),sha256);
    const key=slug+':'+fixture+':'+sha256;if(seen.has(key))continue;seen.add(key);
    await page.goto(base+'#lesson/'+slug);
    const editor=page.getByRole('textbox',{name:'Python program source'}),id=n=>page.locator('#'+n);
    await editor.waitFor();
    const index=masteryLessons[slug].cases.findIndex(f=>f.id===fixture);
    assert.ok(index>=0);
    await id('case').selectOption(String(index));
    await editor.press('Control+a');await page.keyboard.insertText(result.source);
    await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    const saved=await page.evaluate(({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')||'{}').programs?.[slug]?.[index],{slug,index});
    const persisted=saved??masteryLessons[slug].cases[index].program;
    assert.equal(persisted,result.source);
    const download=async n=>{const [f]=await Promise.all([page.waitForEvent('download'),id(n).click()]);return readFile(await f.path(),'utf8');};
    await id('editor-tools').evaluate(e=>e.open=true);
    const py=await download('download-source');assert.equal(py,result.source);
    await id('editor-tools').evaluate(e=>e.open=false);
    const ipynb=await download('download-notebook'),book=JSON.parse(ipynb);
    assert.equal(book.cells.at(-1).source,result.source);
    assert.equal(book.metadata.cuda_lab.case,fixture);
    const prefix=slug+'--'+fixture+'--'+sha256.slice(0,12);
    await writeFile(join(directory,'all-current-exports',prefix+'.py'),py);
    await writeFile(join(directory,'all-current-exports',prefix+'.ipynb'),ipynb);
    replay.push({slug,fixture,originalRunId:result.runId,sourceSha256:sha256,persistedSha256:hash(persisted),pySha256:hash(py),notebookSourceSha256:hash(book.cells.at(-1).source),notebookFileSha256:hash(ipynb)});
  }
  await writeFile(join(directory,'export-audit.json'),JSON.stringify({release:release.id,commit:release.commit,records:replay},null,2));
  console.log(replay.length,'distinct actual submitted source identities matched real current editor .py and .ipynb downloads and saved draft.');
}finally{for(const fn of hooks.reverse())await fn();}
