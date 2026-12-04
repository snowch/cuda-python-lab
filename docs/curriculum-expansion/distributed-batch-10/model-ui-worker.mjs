import assert from "node:assert/strict";
import {test} from "node:test";
import {readFile,mkdir,writeFile,appendFile} from "node:fs/promises";
import {resolve} from "node:path";
import {launchChromium,serveBuild} from "../../../tests/browser-support.mjs";
import {verifyVisual} from "./visual-test-helper.mjs";
import {chapters} from "./chapters.mjs";
const out=process.env.E167_UI;
if(!out)throw Error("Set E167_UI to a new external directory");
const files=["chapters.mjs","partition.mjs","topology.mjs","collectives.mjs","scaling.mjs","numeric-answer.mjs"];
const answers={partition:["2.0,2e0,2,1,84,1","3.0,4e0,2,4,1"],topology:["10.0,1.6e4,4"],collectives:["13,28,41,56,2.4e1,96"],scaling:["17.0,32,YES"]};
async function measure(page){const g=await page.evaluate(()=>({width:innerWidth,root:document.documentElement.scrollWidth,targets:[...document.querySelectorAll("#model button,#model input,#model a")].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility==="visible").map(e=>({name:e.textContent.trim()||e.tagName,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})),overflow:[...document.querySelectorAll("#model *")].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>innerWidth+.5).map(e=>e.tagName)}));assert.ok(g.root<=g.width,JSON.stringify(g));assert.deepEqual(g.overflow,[]);assert.ok(g.targets.length>=5);assert.ok(g.targets.every(x=>x.width>=44&&x.height>=44),JSON.stringify(g));return g;}
const width=Number(process.env.E167_WIDTH),theme=process.env.E167_THEME;
assert.ok([320,390,820,1440].includes(width));assert.ok(["light","dark"].includes(theme));
test(`E167: four staged journeys at ${width}/${theme}`,{timeout:300000},async t=>{
 await mkdir(out,{recursive:false});const log=resolve(out,"journeys.jsonl");await writeFile(log,"",{flag:"wx"});const url=await serveBuild(t),browser=await launchChromium(t),screens=[];
 {
   if([390,820].includes(width)){const referencePage=await browser.newPage({viewport:{width,height:850},hasTouch:true,colorScheme:theme,reducedMotion:"reduce"});try{await referencePage.goto(url+"#lesson/first-value");await referencePage.getByRole("textbox",{name:"Python program source"}).waitFor();const filename="lesson1-"+width+"-"+theme+".png";await referencePage.screenshot({path:resolve(out,filename),fullPage:true});screens.push(filename);}finally{await referencePage.close();}}
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:true,colorScheme:theme,reducedMotion:"reduce"});const errors=[];page.on("pageerror",e=>errors.push(String(e)));
  try{

   await page.route(url+"stage/**",async route=>{const file=new URL(route.request().url()).pathname.split("/").at(-1);
    if(file==="model.html")return route.fulfill({contentType:"text/html",body:`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Staged verification only</title><style>body{font:16px/1.5 system-ui;margin:12px;color:${theme==="dark"?"#e4efeb":"#193237"};background:${theme==="dark"?"#142326":"#f7faf9"}}main{max-width:720px;margin:auto}button,input{font:inherit}button{padding:6px 10px;color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px}button[aria-pressed=true]{font-weight:bold;text-decoration:underline}button:focus-visible,input:focus-visible,a:focus-visible{outline:3px solid #478baf}a{color:inherit}pre{border:1px solid currentColor}input{color:inherit;background:transparent;border:1px solid currentColor}</style><main id="model"></main></html>`});
    if(files.includes(file))return route.fulfill({contentType:"text/javascript",body:await readFile(new URL(file,import.meta.url),"utf8")});return route.abort();});
   await page.goto(url+"stage/model.html");
   for(const [lab,c] of Object.entries(chapters)){
    await page.evaluate(async ({lab,url})=>{const {mountModel}=await import(url+"stage/chapters.mjs");mountModel(document.querySelector("#model"),lab);},{lab,url});
    const next=page.getByRole("button",{name:"Next",exact:true}),prev=page.getByRole("button",{name:"Previous",exact:true}),reset=page.getByRole("button",{name:"Reset",exact:true}),group=page.getByRole("group",{name:"Model case"}),status=page.getByRole("status"),summary=page.locator("[data-model-summary]"),input=page.getByRole("textbox");
    assert.equal(await page.getByRole("button",{name:"Run",exact:true}).count(),0);assert.equal(await page.getByRole("link",{name:c.reference[0]}).getAttribute("href"),c.reference[1]);
    const start=await measure(page);assert.equal(await next.isDisabled(),true);assert.equal(await summary.textContent(),"No row revealed yet");await input.fill("   ");assert.equal(await next.isDisabled(),true);await input.fill("prediction");assert.equal(await next.isDisabled(),false);await next.focus();await next.press("Enter");assert.match(await status.textContent(),/^Step 1 of /);assert.equal(await next.evaluate(e=>document.activeElement===e),true);
    await next.tap();await prev.tap();assert.match(await status.textContent(),/^Step 1 of /);const worked=lab+"-worked-"+width+"-"+theme+".png";await page.screenshot({path:resolve(out,worked),fullPage:true});screens.push(worked);
    let held=0;const scenarios=[];
    for(const [idx,s] of c.scenarios.entries()){
     const choice=group.getByRole("button",{name:s.label,exact:true});await choice.tap();assert.equal(await choice.getAttribute("aria-pressed"),"true");assert.equal(await status.textContent(),"Before first step");assert.equal(await summary.textContent(),"No row revealed yet");
     assert.equal(await next.isDisabled(),true);

     if(s.check){const check=page.getByRole("button",{name:"Check answer"});assert.equal(await next.isDisabled(),true);await input.fill("   ");await check.tap();assert.equal(await next.isDisabled(),true);await input.fill("wrong");await check.tap();assert.equal(await next.isDisabled(),true);assert.equal(await summary.textContent(),"No row revealed yet");await input.fill(answers[lab][held++]);await check.tap();assert.equal(await next.isDisabled(),false);}
     else{await input.fill("   ");assert.equal(await next.isDisabled(),true);await input.fill("prediction");assert.equal(await next.isDisabled(),false);assert.equal(await input.evaluate(e=>document.activeElement===e),true);assert.equal(await page.getByRole("button",{name:"Check answer"}).count(),0);}
     const geometry=await measure(page),stepGeometry=[],observed=[],intermediate=[];for(let step=1;step<=s.rows().length;step++){await next.tap();assert.equal(await status.textContent(),"Step "+step+" of "+s.rows().length);stepGeometry.push(await measure(page));observed.push(await summary.locator("dt,dd").allTextContents());if(await verifyVisual(page.locator("#model"),s,step-1)){const shot=lab+"-"+idx+"-step-"+step+"-"+width+"-"+theme+".png";await page.screenshot({path:resolve(out,shot),fullPage:true});screens.push(shot);intermediate.push(shot);}}
     const expected=s.rows().map(row=>Object.entries(row).flatMap(([k,v])=>[k,String(v)]));assert.deepEqual(observed,expected);
     const filename=lab+"-"+idx+"-"+width+"-"+theme+".png";await page.screenshot({path:resolve(out,filename),fullPage:true});screens.push(filename);
     if(s.check){await input.fill("changed");}else{await input.fill("new prediction");}assert.equal(await next.isDisabled(),!!s.check);assert.equal(await summary.textContent(),"No row revealed yet");
     await reset.tap();assert.equal(await input.inputValue(),"");assert.equal(await status.textContent(),"Before first step");assert.equal(await next.isDisabled(),true);
     scenarios.push({case:s.label,geometry,stepGeometry,observed,intermediate,screenshot:filename});
    }
    assert.deepEqual(errors,[]);await appendFile(log,JSON.stringify({lab,width,theme,start,scenarios,keyboard:true,touchEmulated:true,reducedMotion:true,browser:browser.version()})+"\n");
   }
  }finally{await page.close();}
 }
 await writeFile(resolve(out,"screenshots.json"),JSON.stringify(screens,null,2));
});
