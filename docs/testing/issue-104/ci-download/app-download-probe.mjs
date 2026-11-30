import {readFile} from 'node:fs/promises';
import {serveBuild,launchChromium} from '../../../../tests/browser-support.mjs';
const teardown=[],t={after:f=>teardown.unshift(f),diagnostic:console.log};
const url=await serveBuild(t),browser=await launchChromium(t);
try {
 for (const label of ['single-context-12-clicks','fresh-context-7-clicks']) {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  const events=[];
  await page.addInitScript(()=>{
   window.probe=[];
   document.addEventListener('click',e=>{
    const a=e.target.closest('a[download]'),b=e.target.closest('#download-source,#download-notebook');
    if(a||b)window.probe.push({kind:a?'anchor':'button',name:a?.download??b?.id,trusted:e.isTrusted,active:navigator.userActivation.isActive});
   },true);
  });
  page.on('download',d=>events.push(d.suggestedFilename()));
  await page.goto(url+'#lesson/vector-add');
  const tools=page.locator('#editor-tools'),source=page.locator('#download-source'),notebook=page.locator('#download-notebook');
  await page.locator('#map-foundations').waitFor();
  const count=label.includes('12')?12:7;
  let completed=0;
  for(let i=1;i<=count;i++){
   const control=i%2?source:notebook;
   await tools.evaluate((e,open)=>e.open=open,i%2===1);
   const [result]=await Promise.allSettled([page.waitForEvent('download',{timeout:4000}),control.click()]);
   const clickEvents=await page.evaluate(()=>window.probe.slice(-2));
   if(result.status==='fulfilled'){const bytes=await readFile(await result.value.path());completed++;console.log(JSON.stringify({label,attempt:i,download:result.value.suggestedFilename(),bytes:bytes.length,clickEvents}));}
   else {console.log(JSON.stringify({label,attempt:i,download:null,error:result.reason.message.split('\n')[0],clickEvents}));break;}
  }
  console.log(JSON.stringify({label,completed,observed:events.length}));
  await page.close();
 }
}finally{for(const f of teardown)await f();}
