import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile,mkdir,writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launchChromium,serveBuild } from "../../../tests/browser-support.mjs";
const out=process.env.E149_UI;
if(!out)throw Error("Set E149_UI to a new external directory");
test("isolated model component keyboard, touch and responsive layouts",{timeout:300000},async t=>{
  await mkdir(out,{recursive:false});
  const url=await serveBuild(t),browser=await launchChromium(t);
  const files=["chapters.mjs","common.mjs","mma.mjs","gemm.mjs","attention.mjs","kv-cache.mjs","routing.mjs"],records=[];
  for(const width of [320,390,820,1440])for(const theme of ["light","dark"]){
    const page=await browser.newPage({viewport:{width,height:850},hasTouch:true});
    try{
      await page.route(url+"stage/**",async route=>{
        const file=new URL(route.request().url()).pathname.split("/").at(-1);
        if(file==="model.html")return route.fulfill({contentType:"text/html",body:`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Staged model verification only</title><style>body{font:16px/1.5 system-ui;margin:12px;color:${theme==="dark"?"#e4efeb":"#193237"};background:${theme==="dark"?"#142326":"#f7faf9"}}main{max-width:720px;margin:auto}button{font:inherit;margin:4px;padding:6px 10px;max-width:100%}button:focus-visible{outline:3px solid #478baf}button[aria-pressed=true]{font-weight:bold;text-decoration:underline}table{text-align:left}th,td{padding:4px;vertical-align:top}</style><main id="model"></main></html>`});
        if(files.includes(file))return route.fulfill({contentType:"text/javascript",body:await readFile(new URL(file,import.meta.url),"utf8")});
        return route.abort();
      });
      await page.goto(url+"stage/model.html");
      for(const lab of ["mma","gemm","attention","kv-cache","routing"]){
        await page.evaluate(async ({lab,url})=>{const {mountModel}=await import(url+"stage/chapters.mjs");mountModel(document.querySelector("#model"),lab);},{lab,url});
        const next=page.getByRole("button",{name:"Next",exact:true});
        await next.focus();await next.press("Enter");
        assert.match(await page.getByRole("status").textContent(),/^Step 1 of /);
        await next.tap();assert.match(await page.getByRole("status").textContent(),/^Step 2 of /);
        await page.getByRole("button",{name:"Previous",exact:true}).tap();
        assert.match(await page.getByRole("status").textContent(),/^Step 1 of /);
        const group=page.getByRole("group",{name:"Model case"});
        await group.getByRole("button").last().tap();
        assert.match(await page.getByRole("status").textContent(),/^Before first step/);
        await next.tap();
        const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,
          targets:[...document.querySelectorAll("button")].map(b=>Math.round(b.getBoundingClientRect().height))}));
        assert.ok(geometry.scroll<=geometry.width,JSON.stringify(geometry));
        assert.ok(geometry.targets.every(h=>h>=44),JSON.stringify(geometry));
        await page.screenshot({path:resolve(out,lab+"-"+width+"-"+theme+".png"),fullPage:true});
        await page.getByRole("button",{name:"Reset",exact:true}).tap();
        assert.match(await page.getByRole("status").textContent(),/^Before first step/);
        // Held-out scenario: advance all steps and check the final semantic value.
        await group.getByRole("button").last().tap();
        const total=await page.evaluate(async ({lab,url})=>{
          const {chapters}=await import(url+"stage/chapters.mjs");
          return chapters[lab].scenarios.at(-1).rows().length;
        },{lab,url});
        for(let step=1;step<=total;step++){
          await next.tap();assert.equal(await page.getByRole("status").textContent(),"Step "+step+" of "+total);
        }
        const rows=await page.locator("tbody tr").evaluateAll(items=>Object.fromEntries(items.map(r=>[r.querySelector("th").textContent,r.querySelector("td").textContent])));
        const keyAndExpected={mma:["Updated accumulator","0 4 -2 / 8 9 1 / 16 0 9"],gemm:["A requests","45"],attention:["Output","7"],"kv-cache":["Logical bytes","576"],routing:["Permutation","2, 4, 0, 1, 3, 5, 6"]}[lab];
        assert.equal(rows[keyAndExpected[0]],keyAndExpected[1],JSON.stringify(rows));
        const finalGeometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
        assert.ok(finalGeometry.scroll<=finalGeometry.width,JSON.stringify(finalGeometry));
        await page.screenshot({path:resolve(out,lab+"-held-out-"+width+"-"+theme+".png"),fullPage:true});
        await page.getByRole("button",{name:"Reset",exact:true}).tap();
        assert.match(await page.getByRole("status").textContent(),/^Before first step/);
        const guided=lab==="mma"?[["Change C",3,{"Updated accumulator":"22 2 / 8 -8"}]]:lab==="gemm"?[["Even columns",2,{"A requests":"12","B requests":"24"}]]:lab==="attention"?[["Missing numerator rescale",2,{"New max":"3"}]]:lab==="kv-cache"?[["Select head 1",2,{"KV head":"0"}],["Four byte storage",2,{"Logical bytes":"384"}]]:lab==="routing"?[["Change last token",7,{"Permutation":"1, 3, 4, 0, 2"}]]:[];
        for(const [label,steps,expectedRows] of guided){
          await group.getByRole("button",{name:label,exact:true}).tap();
          for(let step=1;step<=steps;step++)await next.tap();
          assert.equal(await page.getByRole("status").textContent(),"Step "+steps+" of "+steps);
          const values=await page.locator("tbody tr").evaluateAll(items=>Object.fromEntries(items.map(r=>[r.querySelector("th").textContent,r.querySelector("td").textContent])));
          for(const [key,value] of Object.entries(expectedRows))assert.equal(values[key],value);
          const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,targets:[...document.querySelectorAll("button")].map(b=>Math.round(b.getBoundingClientRect().height))}));
          assert.ok(g.scroll<=g.width&&g.targets.every(h=>h>=44),JSON.stringify(g));
          await page.screenshot({path:resolve(out,lab+"-"+label.toLowerCase().replaceAll(" ","-")+"-"+width+"-"+theme+".png"),fullPage:true});
          records.push({lab,case:label,width,theme,geometry:g,rows:values});
        }
        records.push({lab,case:"held-out",width,theme,finalGeometry,rows});
        records.push({lab,width,theme,geometry,keyboard:true,touchEmulated:true});
      }
    }finally{await page.close();}
  }
  await writeFile(resolve(out,"geometry.json"),JSON.stringify(records,null,2));
});
