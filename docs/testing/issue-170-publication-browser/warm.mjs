import {chromium} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';import {readFile} from 'node:fs/promises';import {createServer} from 'node:http';import {join,extname} from 'node:path';import assert from 'node:assert/strict';
const prior=JSON.parse(fs.readFileSync('prior-release.json')),current=JSON.parse(fs.readFileSync('current-release.json'));
let publication=prior.id;const prefix='/cuda-python-lab/',root='/workspace/publication-replay';
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.mp4':'video/mp4','.webp':'image/webp','.vtt':'text/vtt','.woff2':'font/woff2'};
const log=(kind,data={})=>fs.appendFileSync('warm-events.jsonl',JSON.stringify({time:new Date().toISOString(),kind,...data})+'\n');
const server=createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost'),path=u.pathname.slice(prefix.length)||'index.html';
 if(req.method!=='GET'||!u.pathname.startsWith(prefix))return res.writeHead(404).end();
 const file=path==='sw.js'?'sw.js':join(root,path.startsWith('releases/')?path:join('releases',publication,path));
 try {const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':'no-store'});res.end(data);log('serve',{path,publication,bytes:data.length});}
 catch(e){res.writeHead(404).end();log('serve-error',{path,error:String(e)});}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix;
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const ctx=await b.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
await ctx.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
const p=await ctx.newPage(),id=n=>p.locator('#'+n),editor=p.getByRole('textbox',{name:'Python program source'}),pageErrors=[];
p.on('pageerror',e=>{pageErrors.push(e.message);log('pageerror',{error:e.message})});
ctx.on('requestfailed',r=>log('requestfailed',{url:r.url(),error:r.failure()}));
const capture=async n=>p.screenshot({path:'warm-'+n+'.jpg',type:'jpeg',quality:85});
const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
const release=()=>p.locator('meta[name="gpu-release"]').getAttribute('content');
const go=async(slug,title)=>{await p.goto(base+'#lesson/'+slug);await p.getByRole('heading',{name:title,exact:true}).waitFor();};
const notebook=async name=>{const [d]=await Promise.all([p.waitForEvent('download'),id('download-notebook').click()]);const data=await readFile(await d.path());fs.writeFileSync(name+'.ipynb',data);return data;};
const modelTitle='Shared memory on Jetson'; // derive observed title from catalog after navigation
try {
 console.log('Chromium',b.version(), 'prior',prior.id,prior.commit,'current',current.id,current.commit);
 await p.goto(base+'?download=1#lesson/first-value');await editor.waitFor();await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
 await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();
 await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:120000});await capture('prior-ready');await id('app-status-close').click();
 assert.equal(await release(),prior.id);assert.equal(await p.locator('#lesson-nav .lesson-link').count(),49);
 await id('prediction').fill('Prior first-value prediction: one thread writes 42');await saved();
 const mastery='mastery-block-choice';const masteryTitle=await id('lesson-nav').locator('a[href="#lesson/'+mastery+'"] span').nth(1).textContent();
 await go(mastery,masteryTitle);await editor.waitFor();await id('case').selectOption({label:'Independent · 129 values, choose width'});await saved();
 const draft=await editor.innerText();const changed=draft.replace('WIDTH = 64','WIDTH = 32');assert.notEqual(changed,draft);
 await editor.press('Control+a');await p.keyboard.insertText(changed);await id('prediction').fill('Prior mastery prediction: width 32');await saved();
 const before=await notebook('prior-notebook');assert.equal(JSON.parse(before).cells.at(-1).source,changed);
 const jetsonTitle=await id('lesson-nav').locator('a[href="#lesson/jetson-memory"] span').nth(1).textContent();
 await go('jetson-memory',jetsonTitle);await id('architecture-model').waitFor();
 const choice=id('architecture-model').getByRole('group',{name:'Model case'}).getByRole('button').last();await choice.tap();await id('prediction').fill('Prior Jetson note: shared physical memory is not automatic synchronization');await saved();await id('complete').check();await id('completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();await capture('prior-note');
 await go(mastery,masteryTitle);await editor.waitFor();
 await ctx.setOffline(true);await p.reload();await editor.waitFor();assert.equal(await release(),prior.id);assert.equal(await id('prediction').inputValue(),'Prior mastery prediction: width 32');await capture('prior-offline');
 await ctx.setOffline(false);publication=current.id;log('publication-switch',{prior:prior.id,current:current.id});
 await id('app-status-open').click();await id('app-status-details').locator('summary').click();await id('check-update').click();await id('version-status').filter({hasText:'Update available'}).waitFor({timeout:60000});assert.match(await id('version-detail').innerText(),/saved work is kept/);await capture('available');
 await id('download-update').filter({hasText:'Update offline copy'}).click();await id('restart-update').waitFor({state:'visible',timeout:120000});assert.equal(await release(),prior.id);await capture('pending');
 await id('restart-update').click();await p.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id,current.id);await editor.waitFor();
 assert.equal(await id('prediction').inputValue(),'Prior mastery prediction: width 32');assert.equal(await id('case').locator('option:checked').innerText(),'Independent · 129 values, choose width');
 const after=await notebook('current-notebook');assert.deepEqual(after,before,'notebook bytes exactly equal');await capture('current-draft');
 await go('jetson-memory',jetsonTitle);await id('architecture-model').waitFor();assert.equal(await choice.getAttribute('aria-pressed'),'true');assert.equal(await id('prediction').inputValue(),'Prior Jetson note: shared physical memory is not automatic synchronization');assert.ok(await id('complete').isChecked());await capture('current-note');
 await go('first-value','Write your first GPU value');assert.equal(await id('prediction').inputValue(),'Prior first-value prediction: one thread writes 42');
 await ctx.setOffline(true);await p.reload();await editor.waitFor();assert.equal(await release(),current.id);assert.equal(await id('prediction').inputValue(),'Prior first-value prediction: one thread writes 42');
 const links=await id('lesson-nav').locator('.lesson-link').evaluateAll(a=>a.map(e=>({href:e.getAttribute('href'),title:e.querySelectorAll('span')[1].textContent})));
 assert.equal(links.length,53);assert.equal(new Set(links.map(x=>x.href)).size,53);
 for(const {href,title} of links){await p.goto(base+href);await p.getByRole('heading',{name:title,exact:true}).waitFor();await p.locator('#run,#architecture-model').first().waitFor({state:'attached'});assert.equal(await release(),current.id);assert.equal(await p.evaluate(()=>navigator.onLine),false);log('offline-route',{href,title,release:current.id});console.log('offline',href,title);}
 await capture('final-offline-route');assert.deepEqual(pageErrors,[]);
 fs.writeFileSync('warm-result.json',JSON.stringify({browser:b.version(),prior:{id:prior.id,commit:prior.commit},current:{id:current.id,commit:current.commit},routes:links,priorOffline:true,currentOffline:true,note:true,case:true,prediction:true,draft:true,completion:true,exactNotebookBytes:true},null,2));
 console.log('PASS: warm upgrade and 53 offline routes; exact notebook bytes');
} catch(e){log('failure',{error:String(e),url:p.url()});await capture('failure').catch(()=>{});throw e;}
finally{await ctx.close();await b.close();server.closeAllConnections();server.close();}
