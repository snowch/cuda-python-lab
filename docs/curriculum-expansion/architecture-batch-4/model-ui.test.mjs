import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile,mkdir,writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launchChromium,serveBuild } from "../../../tests/browser-support.mjs";
const out=process.env.E141_UI;
if(!out)throw Error("Set E141_UI to a new external directory");
test("isolated model component keyboard, touch and responsive layouts",{timeout:180000},async t=>{
  await mkdir(out,{recursive:false});
  const url=await serveBuild(t),browser=await launchChromium(t);
  const files=["chapters.mjs","warp.mjs","cache.mjs","mixed.mjs"],records=[];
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
      for(const lab of ["warp","cache","mixed"]){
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
        if(lab==="mixed"){
          await group.getByRole("button",{name:"Running total",exact:true}).tap();
          assert.ok(await page.getByText("Terms: 2049, 1, −2048.",{exact:false}).isVisible());
          assert.match(await page.getByRole("status").textContent(),/^Before first step/);
          for(let i=1;i<=4;i++){await next.tap();assert.match(await page.getByRole("status").textContent(),new RegExp("^Step "+i+" of 4"));}
          const labels=await page.locator("tbody tr").evaluateAll(rows=>rows.slice(-3).map(r=>r.querySelector("th").textContent));
          assert.deepEqual(labels,["Original FP32 total","Rounded-input FP32 total","Hypothetical FP16 total"]);
          const totals=await page.locator("tbody tr").evaluateAll(rows=>rows.slice(-3).map(r=>r.querySelector("td").textContent));
          assert.deepEqual(totals,["2","1","0"]);
          const accumulatedGeometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
          assert.ok(accumulatedGeometry.scroll<=accumulatedGeometry.width,JSON.stringify(accumulatedGeometry));
          await page.screenshot({path:resolve(out,"mixed-running-total-"+width+"-"+theme+".png"),fullPage:true});
          await page.getByRole("button",{name:"Reset",exact:true}).tap();
          assert.match(await page.getByRole("status").textContent(),/^Before first step/);
          records.push({lab:"mixed-running-total",width,theme,geometry:accumulatedGeometry,totals,touchEmulated:true});
        }
        records.push({lab,width,theme,geometry,keyboard:true,touchEmulated:true});
      }
    }finally{await page.close();}
  }
  await writeFile(resolve(out,"geometry.json"),JSON.stringify(records,null,2));
});
