import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile,mkdir,writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launchChromium,serveBuild } from "../../../tests/browser-support.mjs";
// Include disabled but visible controls; exclude only genuinely non-rendered targets.
async function measureTargets(page){
  const geometry=await page.evaluate(()=>{
    const targets=[],hidden=[];
    for(const el of document.querySelectorAll("#model button, #model input, #model summary, #model a[href]")){
      const name=el.tagName+":"+(el.getAttribute("aria-label")||el.textContent.trim()||el.type||"");
      const closed=[...document.querySelectorAll("details:not([open])")].some(d=>d.contains(el)&&!d.querySelector(":scope > summary")?.contains(el));
      const style=getComputedStyle(el);
      if(el.closest("[hidden]")||closed||style.visibility==="hidden"||style.visibility==="collapse"||el.getClientRects().length===0){hidden.push(name);continue;}
      const rect=el.getBoundingClientRect();
      targets.push({name,width:rect.width,height:rect.height});
    }
    return {width:innerWidth,scroll:document.documentElement.scrollWidth,targets,hidden};
  });
  assert.ok(geometry.scroll<=geometry.width,JSON.stringify(geometry));
  assert.ok(geometry.targets.length>=6,JSON.stringify(geometry));
  assert.ok(geometry.targets.every(t=>t.height>=44&&t.width>=44),JSON.stringify(geometry));
  return geometry;
}
async function assertHiddenChallenge(page){
  const state=await page.evaluate(()=>{
    const input=document.querySelector("#model input");
    const check=[...document.querySelectorAll("#model button")].find(b=>b.textContent==="Check answer");
    const controls=[input,check];
    return controls.map(el=>{
      el.focus();
      return {hidden:!!el.closest("[hidden]"),inert:!!el.closest("[inert]"),disabled:el.disabled,focused:document.activeElement===el,rects:el.getClientRects().length};
    });
  });
  assert.deepEqual(state,Array.from({length:2},()=>({hidden:true,inert:true,disabled:true,focused:false,rects:0})));
  assert.equal(await page.getByRole("button",{name:"Check answer",exact:true}).count(),0);
  assert.equal(await page.getByRole("textbox").count(),0);
}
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
        await assertHiddenChallenge(page);
        const workedGeometry=await measureTargets(page);
        if(lab==="mma"){
          const a=page.getByRole("table",{name:"A",exact:true}),b=page.getByRole("table",{name:"B",exact:true});
          assert.deepEqual(await a.locator('td[data-selected="true"]').evaluateAll(c=>c.map(x=>x.dataset.coordinate)),["0,0","1,0"]);
          assert.deepEqual(await b.locator('td[data-selected="true"]').evaluateAll(c=>c.map(x=>x.dataset.coordinate)),["0,0","0,1"]);
          assert.equal(await page.getByRole("table",{name:"Prior D",exact:true}).locator('td[data-coordinate="0,0"]').getAttribute("data-value"),"5");
          assert.equal(await page.getByRole("table",{name:"Updated D",exact:true}).locator('td[data-coordinate="0,0"]').getAttribute("data-value"),"7");
          assert.match(await page.locator('[aria-label="MMA tile coordinates"]').textContent(),/D\[0,0\]: 5 \+ A\[0,0\] \(1\) × B\[0,0\] \(2\) = 7/);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"worked tile must fit");
          await page.screenshot({path:resolve(out,"mma-worked-"+width+"-"+theme+".png"),fullPage:true});
        }
        if(lab==="kv-cache")assert.match(await page.locator("table[data-model-summary]").textContent(),/KV head per query/);
        await next.tap();assert.match(await page.getByRole("status").textContent(),/^Step 2 of /);
        await page.getByRole("button",{name:"Previous",exact:true}).tap();
        assert.match(await page.getByRole("status").textContent(),/^Step 1 of /);
        let correctAttention;
        if(lab==="kv-cache"){
          await next.tap();
          const rows=await page.locator("table[data-model-summary] tbody tr").evaluateAll(items=>Object.fromEntries(items.map(r=>[r.querySelector("th").textContent,r.querySelector("td").textContent])));
          assert.equal(rows["Calculated output (Q-head order)"],"0.238406, 1, 5.761594, 4.238406");
          assert.equal(rows["Calculated output (Q-head order)"],rows["Independent causal recomputation"]);
          await page.getByRole("button",{name:"Previous",exact:true}).tap();
        }
        if(lab==="attention"){
          await next.tap();
          correctAttention=await page.locator("table[data-model-summary] tbody tr").evaluateAll(items=>Object.fromEntries(items.map(r=>[r.querySelector("th").textContent,r.querySelector("td").textContent])));
          await page.getByRole("button",{name:"Previous",exact:true}).tap();
        }
        const group=page.getByRole("group",{name:"Model case"});
        await group.getByRole("button").last().tap();
        if(lab==="attention"||lab==="kv-cache")assert.match(await page.locator("#model").textContent(),/Separate conceptual (exercise|layout), not the (held-out CUDA program|CUDA fixture)/);
        assert.match(await page.getByRole("status").textContent(),/^Before first step/);
        if(lab==="attention"||lab==="kv-cache"){
          assert.match(await page.locator("#model").textContent(),/browser CUDA execution is unavailable/);
          assert.equal(await page.getByRole("button",{name:"Run",exact:true}).count(),0);
          assert.equal(await page.locator("#run-output, #run-status, textarea").count(),0);
          assert.equal(await page.getByText("Optional unverified GPU reference source",{exact:true}).count(),1);
          assert.equal(await next.isDisabled(),true);
          const disclosure=page.getByText("Optional unverified GPU reference source",{exact:true});
          await disclosure.tap();
          await page.getByText("Held-out learner source",{exact:true}).tap();
          assert.match(await page.locator("pre").last().textContent(),/    pass\n/);
          const referenceGeometry=await measureTargets(page);
          assert.ok(referenceGeometry.targets.filter(t=>t.name.startsWith("SUMMARY:")).length===3,JSON.stringify(referenceGeometry));
          records.push({lab,case:"reference-open",width,theme,geometry:referenceGeometry});
          await disclosure.tap();
          const input=page.getByRole("textbox",{name:lab==="attention"?/Predicted final output/:/KV head, logical bytes/});
          assert.equal(await input.isEnabled(),true);
          assert.equal(await page.getByRole("button",{name:"Check answer"}).isEnabled(),true);
          const challengeGeometry=await measureTargets(page);
          assert.ok(challengeGeometry.targets.some(t=>t.name.startsWith("INPUT:"))&&challengeGeometry.targets.some(t=>t.name==="BUTTON:Check answer"),JSON.stringify(challengeGeometry));
          await input.fill(lab==="attention"?"8":"1, 120, append");
          await page.getByRole("button",{name:"Check answer"}).tap();
          assert.equal(await next.isDisabled(),true);
          assert.match(await page.locator("table[data-model-summary]").textContent(),/No row revealed yet/);
          if(lab==="kv-cache")assert.match(await page.locator("#model").textContent(),/At capacity, reject the append/);
          await input.fill(lab==="attention"?((2+8*Math.exp(-2))/(1+Math.exp(-2))).toFixed(3):"1, 120, reject");
          await page.getByRole("button",{name:"Check answer"}).tap();
          assert.equal(await next.isDisabled(),false);
        }
        await next.tap();
        if(lab!=="attention"&&lab!=="kv-cache")await assertHiddenChallenge(page);
        const geometry=await measureTargets(page);
        await page.screenshot({path:resolve(out,lab+"-"+width+"-"+theme+".png"),fullPage:true});
        await page.getByRole("button",{name:"Reset",exact:true}).tap();
        assert.match(await page.getByRole("status").textContent(),/^Before first step/);
        // Held-out scenario: advance all steps and check the final semantic value.
        await group.getByRole("button").last().tap();
        if(lab==="attention"||lab==="kv-cache"){
          assert.equal(await next.isDisabled(),true);
          const input=page.getByRole("textbox",{name:lab==="attention"?/Predicted final output/:/KV head, logical bytes/});
          assert.equal(await input.inputValue(),"");
          await input.fill(lab==="attention"?((2+8*Math.exp(-2))/(1+Math.exp(-2))).toFixed(3):"1, 120, reject");
          await page.getByRole("button",{name:"Check answer"}).tap();
        }
        const total=await page.evaluate(async ({lab,url})=>{
          const {chapters}=await import(url+"stage/chapters.mjs");
          return chapters[lab].scenarios.at(-1).rows().length;
        },{lab,url});
        for(let step=1;step<=total;step++){
          await next.tap();assert.equal(await page.getByRole("status").textContent(),"Step "+step+" of "+total);
        }
        const rows=await page.locator("table[data-model-summary] tbody tr").evaluateAll(items=>Object.fromEntries(items.map(r=>[r.querySelector("th").textContent,r.querySelector("td").textContent])));
        const keyAndExpected={mma:["Updated accumulator","0 4 -2 / 8 9 1 / 16 0 9"],gemm:["A requests","45"],attention:["Output",String(Number(((2+8*Math.exp(-2))/(1+Math.exp(-2))).toFixed(6)))],"kv-cache":["Logical bytes","120"],routing:["Permutation","2, 4, 0, 1, 3, 5, 6"]}[lab];
        assert.equal(rows[keyAndExpected[0]],keyAndExpected[1],JSON.stringify(rows));
        const finalGeometry=await measureTargets(page);
        await page.screenshot({path:resolve(out,lab+"-held-out-"+width+"-"+theme+".png"),fullPage:true});
        await page.getByRole("button",{name:"Reset",exact:true}).tap();
        assert.match(await page.getByRole("status").textContent(),/^Before first step/);
        const guided=lab==="mma"?[["Change C",3,{"Updated accumulator":"22 2 / 8 -8"}]]:lab==="gemm"?[["Even columns",2,{"A requests":"12","B requests":"24"}]]:lab==="attention"?[["Missing numerator rescale",2,{"New max":"3"}]]:lab==="kv-cache"?[["Append token",2,{"Calculated output (Q-head order)":"0.298126, 2, 5.85563, 6.891776"}],["Wrong head",2,{"Calculated output (Q-head order)":"0.238406, 5, 1.761594, 4.238406"}],["Select head 1",2,{"KV head":"0","Ideal read bytes per Q head, layer, batch item":"48"}],["Four byte storage",2,{"Logical bytes":"384"}]]:lab==="routing"?[["Change last token",7,{"Permutation":"1, 3, 4, 0, 2"}]]:[];
        for(const [label,steps,expectedRows] of guided){
          await group.getByRole("button",{name:label,exact:true}).tap();
          for(let step=1;step<=steps;step++)await next.tap();
          assert.equal(await page.getByRole("status").textContent(),"Step "+steps+" of "+steps);
          const values=await page.locator("table[data-model-summary] tbody tr").evaluateAll(items=>Object.fromEntries(items.map(r=>[r.querySelector("th").textContent,r.querySelector("td").textContent])));
          for(const [key,value] of Object.entries(expectedRows))assert.equal(values[key],value);
          if(lab==="attention"){
            const den=1+Math.exp(-3)+Math.exp(-2);
            const good=8+2*Math.exp(-3)+4*Math.exp(-2),bad=8+2*Math.exp(-1)+4;
            const near=(actual,wanted)=>assert.ok(Math.abs(Number(actual)-wanted)<2e-5,actual+" vs "+wanted);
            near(correctAttention.Numerator,good);near(correctAttention.Output,good/den);
            near(values.Numerator,bad);near(values.Output,bad/den);
            assert.ok(Number(values.Output)>Number(correctAttention.Output)+1);
            near(values.Sum,den);
          }
          await assertHiddenChallenge(page);
          const g=await measureTargets(page);
          await page.screenshot({path:resolve(out,lab+"-"+label.toLowerCase().replaceAll(" ","-")+"-"+width+"-"+theme+".png"),fullPage:true});
          records.push({lab,case:label,width,theme,geometry:g,rows:values});
        }
        records.push({lab,case:"held-out",width,theme,finalGeometry,rows});
        records.push({lab,width,theme,workedGeometry,geometry,keyboard:true,touchEmulated:true});
      }
    }finally{await page.close();}
  }
  await writeFile(resolve(out,"geometry.json"),JSON.stringify(records,null,2));
});
