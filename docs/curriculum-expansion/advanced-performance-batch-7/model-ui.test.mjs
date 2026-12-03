// Staged component in a temporary routed page; production source unchanged.
import assert from "node:assert/strict";
import {test} from "node:test";
import {readFile,mkdir,writeFile,appendFile} from "node:fs/promises";
import {resolve} from "node:path";
import {launchChromium,serveBuild} from "../../../tests/browser-support.mjs";
import {chapters} from "./chapters.mjs";
const out=process.env.E155_UI;
if(!out)throw Error("Set E155_UI to a new external directory");
const files=["chapters.mjs","instructions.mjs","atomic-ordering.mjs","lifetimes.mjs","graphs.mjs"];
const answers={instructions:["D","6"],atomic:[null,"no, yes"],lifetimes:[null,"copy, 6144"],graphs:[null,"individual, 4"]};
const finalValues={instructions:["Finish tick","6"],atomic:["Result","F=0, P skipped; F=1, P=0 or 42"],lifetimes:["Peak live logical bytes","6144"],graphs:["Decision at selected repeats","Individual"]};
async function measure(page){
 const result=await page.evaluate(()=>{
  const targets=[...document.querySelectorAll("#model button,#model input,#model a[href],#model summary")].filter(e=>e.getClientRects().length&&!e.closest("[hidden]")&&getComputedStyle(e).visibility==="visible").map(e=>({name:e.getAttribute("aria-label")||e.textContent.trim()||e.tagName,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}));
  const overflowing=[...document.querySelectorAll("#model, #model *")].filter(e=>e.getClientRects().length&&!e.closest("[hidden]")&&e.getBoundingClientRect().right>innerWidth+0.5).map(e=>({tag:e.tagName,text:e.textContent.trim().slice(0,100),right:e.getBoundingClientRect().right,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}));
  return {width:innerWidth,root:document.documentElement.scrollWidth,targets,overflowing};
 });
 assert.ok(result.root<=result.width,JSON.stringify(result));
 assert.ok(result.targets.length>=5);
 assert.ok(result.targets.every(t=>t.width>=44&&t.height>=44),JSON.stringify(result));
 return result;
}
test("staged responsive model and held-out gates", {timeout:300000}, async t=>{
 await mkdir(out,{recursive:false});
 const url=await serveBuild(t),browser=await launchChromium(t);
 const log=resolve(out,"journeys.jsonl"),screens=[];
 await writeFile(log,"",{flag:"wx"});
 for(const width of [320,390,820,1440])for(const theme of ["light","dark"]){
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:true});
  try{
   await page.route(url+"stage/**",async route=>{
    const file=new URL(route.request().url()).pathname.split("/").at(-1);
    if(file==="model.html")return route.fulfill({contentType:"text/html",body:`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Staged model verification only</title><style>body{font:16px/1.5 system-ui;margin:12px;color:${theme==="dark"?"#e4efeb":"#193237"};background:${theme==="dark"?"#142326":"#f7faf9"}}main{max-width:720px;margin:auto}button,input{font:inherit}button{padding:6px 10px;color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px}button[aria-pressed=true]{font-weight:bold;text-decoration:underline}button:focus-visible,input:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #478baf}a{color:inherit}pre{border:1px solid currentColor}summary{display:list-item;min-width:44px;box-sizing:border-box;padding-block:8px}table{text-align:left}</style><main id="model"></main></html>`});
    if(files.includes(file))return route.fulfill({contentType:"text/javascript",body:await readFile(new URL(file,import.meta.url),"utf8")});
    return route.abort();
   });
   const errors=[];page.on("pageerror",e=>errors.push(String(e)));
   await page.goto(url+"stage/model.html");
   for(const [lab,c] of Object.entries(chapters)){
    await page.evaluate(async ({lab,url})=>{const {mountModel}=await import(url+"stage/chapters.mjs");mountModel(document.querySelector("#model"),lab);},{lab,url});
    const next=page.getByRole("button",{name:"Next",exact:true}),prev=page.getByRole("button",{name:"Previous",exact:true}),reset=page.getByRole("button",{name:"Reset",exact:true});
    const group=page.getByRole("group",{name:"Model case"}),status=page.getByRole("status"),table=page.locator("table[data-model-summary]");
    assert.equal(await page.getByRole("button",{name:"Run",exact:true}).count(),0);
    assert.equal(await page.getByRole("textbox").count(),0);
    if(c.reference){
     const separator=c.reference.indexOf(": https://");
     assert.ok(separator>=0);
     const link=page.getByRole("link",{name:c.reference.slice(0,separator),exact:true});
     assert.equal(await link.getAttribute("href"),c.reference.slice(separator+2));
     assert.equal(await link.textContent(),c.reference.slice(0,separator));
    }
    const startGeometry=await measure(page);
    await next.focus();await next.press("Enter");
    assert.match(await status.textContent(),/^Step 1 of /);
    assert.equal(await next.evaluate(e=>document.activeElement===e),true);
    if(c.scenarios[0].rows().length>1){await next.tap();await prev.tap();assert.match(await status.textContent(),/^Step 1 of /);}
    const firstFile=lab+"-worked-"+width+"-"+theme+".png";
    await page.screenshot({path:resolve(out,firstFile),fullPage:true});screens.push(firstFile);
    if(lab==="lifetimes"){
     const buffer=page.getByRole("group",{name:"Select allocation"}).getByRole("button",{name:"A",exact:true});
     await buffer.focus();await buffer.press("Enter");assert.match(await page.locator("#model").textContent(),/A\.view at u/);
    }
    const scenarios=[];
    for(const [idx,s] of c.scenarios.entries()){
     await group.getByRole("button",{name:s.label,exact:true}).tap();
     assert.match(await status.textContent(),/^Before first step/);
     assert.match(await table.textContent(),/No row revealed yet/);
     if(s.check){
      assert.equal(await next.isDisabled(),true);
      const input=page.getByRole("textbox"),check=page.getByRole("button",{name:"Check answer"});
      await input.fill("wrong");await check.tap();assert.equal(await next.isDisabled(),true);assert.match(await table.textContent(),/No row revealed yet/);
      const [choice,answer]=answers[lab];
      if(choice){const option=page.getByRole("group",{name:"Choose eligible instruction"}).getByRole("button",{name:choice,exact:true});await option.focus();await option.press("Enter");}
      await input.fill(answer);await check.tap();assert.equal(await next.isDisabled(),false);
     }else{
      assert.equal(await page.getByRole("textbox").count(),0);
      const hidden=await page.locator("#model input").evaluate(e=>{e.focus();return {disabled:e.disabled,hidden:!!e.closest("[hidden]"),inert:!!e.closest("[inert]"),focused:document.activeElement===e};});
      assert.deepEqual(hidden,{disabled:true,hidden:true,inert:true,focused:false});
     }
     const geometry=await measure(page),count=s.rows().length;
     const stepGeometry=[];
     for(let step=1;step<=count;step++){
      await next.tap();assert.equal(await status.textContent(),"Step "+step+" of "+count);
      stepGeometry.push(await measure(page));
     }
     const observed=await table.locator("tbody tr").evaluateAll(items=>Object.fromEntries(items.map(r=>[r.querySelector("th").textContent,r.querySelector("td").textContent])));
     if(s.check){const [key,value]=finalValues[lab];assert.equal(observed[key],value);}
     const endGeometry=await measure(page),filename=lab+"-"+idx+"-"+width+"-"+theme+".png";
     await page.screenshot({path:resolve(out,filename),fullPage:true});screens.push(filename);
     scenarios.push({case:s.label,geometry,stepGeometry,endGeometry,observed,steps:count,screenshot:filename});
     await reset.tap();assert.match(await status.textContent(),/^Before first step/);
     if(s.check){assert.equal(await next.isDisabled(),true);assert.equal(await page.getByRole("textbox").inputValue(),"");}
    }
    if(c.fixtures){
     await page.getByText("Staged scalar source (execution pending)",{exact:true}).tap();
     await page.getByText("Held-out program (blank kernel)",{exact:true}).tap();
     assert.match(await page.locator("pre").last().textContent(),/    pass\n/);
     await measure(page);
    }
    assert.deepEqual(errors,[]);
    await appendFile(log,JSON.stringify({lab,width,theme,startGeometry,scenarios,keyboard:true,touchEmulated:true,browser:browser.version()})+"\n");
   }
  }finally{await page.close();}
 }
 await writeFile(resolve(out,"screenshots.json"),JSON.stringify(screens,null,2));
});
