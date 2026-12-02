import {chromium} from '/workspace/cuda-90/node_modules/playwright-core/index.mjs';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true});
const errors=[],failed=[],responses=[];
page.on('pageerror',e=>errors.push(String(e)));page.on('requestfailed',r=>failed.push({url:r.url(),error:r.failure()}));
page.on('response',r=>{if(r.status()>=400)responses.push({url:r.url(),status:r.status()});});
try{
 const r=await page.goto('https://snowch.github.io/cuda-python-lab/?check='+Date.now()+'#lesson/first-value',{timeout:30000});
 await page.getByRole('textbox',{name:'Python program source'}).waitFor({timeout:15000}).catch(()=>{});
 await page.screenshot({path:'/tmp/144-publication/live-diagnostic.jpg',type:'jpeg'}).catch(()=>{});
 const body=await page.locator('body').innerText().catch(()=>null);
 const release=await page.locator('meta[name="gpu-release"]').getAttribute('content').catch(()=>null);
 await writeFile('/tmp/144-publication/live-diagnostic.json',JSON.stringify({status:r?.status(),url:page.url(),release,body,errors,failed,responses},null,2));
}finally{await browser.close();}
