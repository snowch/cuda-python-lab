import assert from "node:assert/strict";
import {test} from "node:test";
import {readFile,mkdir,writeFile,appendFile} from "node:fs/promises";
import {resolve} from "node:path";
import {launchChromium,serveBuild} from "./browser-support.mjs";
import {verifyVisual} from "../docs/curriculum-expansion/distributed-batch-10/visual-test-helper.mjs";
import {chapters,routes} from "../src/distributed-model.mjs";
const out=process.env.A170_UI;
if(!out)throw Error("Set A170_UI to a new external directory");
const files=["chapters.mjs","partition.mjs","topology.mjs","collectives.mjs","scaling.mjs","numeric-answer.mjs"];
const answers={partition:["2.0,2e0,2,1,84,1","3.0,4e0,2,4,1"],topology:["10.0,1.6e4,4"],collectives:["13,28,41,56,2.4e1,96"],scaling:["17.0,32,YES"]};
async function measure(page){const g=await page.evaluate(()=>({width:innerWidth,root:document.documentElement.scrollWidth,targets:[...document.querySelectorAll("#architecture-model button,#architecture-model input,#architecture-model a")].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility==="visible").map(e=>({name:e.textContent.trim()||e.tagName,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})),overflow:[...document.querySelectorAll("#architecture-model *")].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>innerWidth+.5).map(e=>e.tagName)}));assert.ok(g.root<=g.width,JSON.stringify(g));assert.deepEqual(g.overflow,[]);assert.ok(g.targets.length>=5);assert.ok(g.targets.every(x=>x.width>=44&&x.height>=44),JSON.stringify(g));return g;}
async function capture(page,path){
 const y=await page.evaluate(()=>scrollY);
 await page.evaluate(()=>scrollTo(0,0));await page.waitForFunction(()=>scrollY===0);
 await page.screenshot({path,fullPage:true});await page.evaluate(y=>scrollTo(0,y),y);
}
const width=Number(process.env.A170_WIDTH),theme=process.env.A170_THEME;
assert.ok([320,390,820,1440].includes(width));assert.ok(["light","dark"].includes(theme));
test(`A170 production: four staged journeys at ${width}/${theme}`,{timeout:300000},async t=>{
 await mkdir(out,{recursive:false});const log=resolve(out,"journeys.jsonl");await writeFile(log,"",{flag:"wx"});const url=await serveBuild(t),browser=await launchChromium(t),screens=[];
 {
   if([390,820].includes(width)){const referencePage=await browser.newPage({viewport:{width,height:850},hasTouch:true,colorScheme:theme,reducedMotion:"reduce"});try{await referencePage.goto(url+"#lesson/first-value");await referencePage.getByRole("textbox",{name:"Python program source"}).waitFor();const filename="lesson1-"+width+"-"+theme+".png";await referencePage.screenshot({path:resolve(out,filename),fullPage:true});screens.push(filename);}finally{await referencePage.close();}}
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:true,colorScheme:theme,reducedMotion:"reduce"});const errors=[];await page.addInitScript(()=>localStorage.setItem("cuda-python-lab:code-runner-intro:3","1"));page.on("pageerror",e=>errors.push(String(e)));
  try{

   for(const [lab,c] of Object.entries(chapters)){
    await page.goto(url+"#lesson/first-value");await page.getByRole("textbox",{name:"Python program source"}).waitFor();
    await page.locator("#course-nav > summary").tap();const jump=page.locator("#part-distributed-contents-jump");await jump.waitFor({state:"visible"});await jump.focus();assert.equal(await jump.evaluate(e=>document.activeElement===e),true);await jump.press("Enter");
    await page.waitForFunction(()=>document.activeElement?.id==="contents-part-distributed-title");
    assert.equal(await page.locator("#lesson-nav .lesson-link").count(),54);
    await page.locator('#contents-distributed a[href="#lesson/'+routes[lab]+'"]').tap();
    await page.getByRole("heading",{name:c.title,exact:true}).waitFor();
    const model=page.locator("#architecture-model");await model.waitFor();assert.match(await model.innerText(),/Hypothetical inputs/);
    assert.equal(await page.locator("#run,#source,#run-output,#download-notebook").count(),0);
    const next=page.getByRole("button",{name:"Next",exact:true}),prev=page.getByRole("button",{name:"Previous",exact:true}),reset=page.getByRole("button",{name:"Reset",exact:true}),group=page.getByRole("group",{name:"Model case"}),status=model.locator(':scope > p[role="status"]'),summary=page.locator("[data-model-summary]"),input=model.locator('input[type="text"]');
    assert.equal(await page.getByRole("button",{name:"Run",exact:true}).count(),0);assert.equal(await page.getByRole("link",{name:c.reference[0]}).getAttribute("href"),c.reference[1]);
    const start=await measure(page);assert.equal(await next.isDisabled(),true);assert.equal(await summary.textContent(),"No row revealed yet");await input.fill("   ");assert.equal(await next.isDisabled(),true);await input.fill("prediction");assert.equal(await next.isDisabled(),false);await next.focus();await next.press("Enter");assert.match(await status.textContent(),/^Step 1 of /);assert.equal(await next.evaluate(e=>document.activeElement===e),true);
    await next.tap();await prev.tap();assert.match(await status.textContent(),/^Step 1 of /);const worked=lab+"-worked-"+width+"-"+theme+".png";await capture(page,resolve(out,worked));screens.push(worked);
    let held=0;const scenarios=[];
    for(const [idx,s] of c.scenarios.entries()){
     const choice=group.getByRole("button",{name:s.label,exact:true});await choice.tap();assert.equal(await choice.getAttribute("aria-pressed"),"true");assert.equal(await status.textContent(),"Before first step");assert.equal(await summary.textContent(),"No row revealed yet");
     assert.equal(await next.isDisabled(),true);

     if(s.check){const check=page.getByRole("button",{name:"Check answer"});assert.equal(await next.isDisabled(),true);await input.fill("   ");await check.tap();assert.equal(await next.isDisabled(),true);await input.fill("wrong");await check.tap();assert.equal(await next.isDisabled(),true);assert.equal(await summary.textContent(),"No row revealed yet");await input.fill(answers[lab][held++]);await check.tap();assert.equal(await next.isDisabled(),false);}
     else{await input.fill("   ");assert.equal(await next.isDisabled(),true);await input.fill("prediction");assert.equal(await next.isDisabled(),false);assert.equal(await input.evaluate(e=>document.activeElement===e),true);assert.equal(await page.getByRole("button",{name:"Check answer"}).count(),0);}
     const geometry=await measure(page),stepGeometry=[],observed=[],intermediate=[];for(let step=1;step<=s.rows().length;step++){await next.tap();assert.equal(await status.textContent(),"Step "+step+" of "+s.rows().length);stepGeometry.push(await measure(page));observed.push(await summary.locator("dt,dd").allTextContents());if(await verifyVisual(page.locator("#architecture-model"),s,step-1)){const shot=lab+"-"+idx+"-step-"+step+"-"+width+"-"+theme+".png";await capture(page,resolve(out,shot));screens.push(shot);intermediate.push(shot);}}
     const expected=s.rows().map(row=>Object.entries(row).flatMap(([k,v])=>[k,String(v)]));assert.deepEqual(observed,expected);
     const filename=lab+"-"+idx+"-"+width+"-"+theme+".png";await capture(page,resolve(out,filename));screens.push(filename);
     if(s.check){await input.fill("changed");}else{await input.fill("new prediction");}assert.equal(await next.isDisabled(),!!s.check);assert.equal(await summary.textContent(),"No row revealed yet");
     await reset.tap();assert.equal(await input.inputValue(),"");assert.equal(await status.textContent(),"Before first step");assert.equal(await next.isDisabled(),true);
     scenarios.push({case:s.label,geometry,stepGeometry,observed,intermediate,screenshot:filename});
    }
    assert.deepEqual(errors,[]);await appendFile(log,JSON.stringify({lab,width,theme,start,scenarios,keyboard:true,touchEmulated:true,reducedMotion:true,browser:browser.version()})+"\n");
   }
  }catch(e){await page.screenshot({path:resolve(out,"failure.png"),fullPage:true});console.error("failure state",await page.evaluate(()=>({url:location.href,active:document.activeElement?.id,navOpen:document.querySelector("#course-nav")?.open})));throw e;}finally{await page.close();}
 }
 await writeFile(resolve(out,"screenshots.json"),JSON.stringify(screens,null,2));
});
