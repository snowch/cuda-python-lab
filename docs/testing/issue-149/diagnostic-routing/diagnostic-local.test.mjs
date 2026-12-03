// Runs the staged full programs inside the existing production editor and actual
// WASM compiler/simulator. No fake executor, shared source or production edits.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile, appendFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";
import { launchChromium, serveBuild } from "../../../tests/browser-support.mjs";
import { cases, expected, program, probes, close } from "./chapters.mjs";

const digest = text => createHash("sha256").update(text).digest("hex");
const outdir = process.env.E149_EVIDENCE;
if (!outdir) throw Error("Set E149_EVIDENCE to a new external directory");
const records = resolve(outdir,"runs.jsonl");
const selectedCases=[...cases,...probes];
assert.equal(selectedCases.length,20);
// Keep this predicate self-contained: Playwright evaluates it in the page.
// A repeated output is not proof of a fresh run (especially the masked case).
function currentResult({source, previousId, caseId}) {
  const record = JSON.parse(localStorage.getItem("cuda-python-lab-v1") || "{}")
    ?.results?.["first-value"]?.[0];
  return record?.source === source && record?.caseId === caseId &&
    typeof record.runId === "string" && record.runId.length > 0 &&
    record.runId !== previousId;
}
function readResult() {
  return JSON.parse(localStorage.getItem("cuda-python-lab-v1") || "{}")
    ?.results?.["first-value"]?.[0] ?? null;
}
// Independent launch contract from fixture dimensions, not parsed from generated source.
export function expectedLaunches(f) {
  const one=(kernel,blocks)=>({kernel,grid:[blocks,1,1],block:[8,1,1],totalThreads:blocks*8});
  let launches;
  switch(f.lab){
    case "mma": launches=[one("mma_scalar",Math.ceil(f.a.length*f.b[0].length/8))];break;
    case "gemm": launches=[one("gemm",Math.ceil(f.a.length*(f.mode==="paired"?Math.ceil(f.b[0].length/2):f.b[0].length)/8))];break;
    case "attention": launches=[one("online",Math.ceil(f.q.length*(f.v[0].length+1)/8))];break;
    case "kv-cache": launches=[one("decode",Math.ceil(f.qHeads*f.d/8))];break;
    case "routing": launches=[one("count_experts",1),one("prefix",1),one("scatter",Math.ceil(f.a.length/8))];break;
    default: throw Error("Unknown fixture");
  }
  return launches.map((x,i)=>({ordinal:i+1,...x}));
}
const caseId = "one"; // pinned course's actual editor fixture; not the staged exercise ID
function parse(stdout, keys) {
  const rows = stdout.split("\n");
  const result = {};
  for (const key of keys) {
    const matching = rows.filter(line => line.startsWith(key + " = "));
    assert.equal(matching.length, 1, "Expected one output field " + key + "\n" + stdout);
    const value = matching[0].slice(key.length + 3);
    result[key] = (key === "dtype" || key.endsWith("_dtype")) ? value : JSON.parse(value);
  }
  return result;
}

test("E149 staged programs: actual WASM and independent correctness", {timeout: 900000}, async t => {
  await mkdir(outdir, {recursive:false});
  await writeFile(records,"",{flag:"wx"});
  const url = await serveBuild(t);
  const browser = await launchChromium(t);
  const page = await browser.newPage({viewport:{width:390,height:850}});
  await page.emulateMedia({colorScheme:"dark"});
  await page.addInitScript(() => localStorage.setItem("cuda-python-lab:code-runner-intro:3","1"));
  const requests=[];
  await page.context().route("**/*", route => {
    const req=route.request();
    if(req.method() !== "GET" || !req.url().startsWith(url)){
      requests.push([req.method(),req.url()]); return route.abort();
    }
    return route.continue();
  });
  await page.goto(url+"#lesson/first-value");
  const editor=page.getByRole("textbox",{name:"Python program source"});
  await editor.waitFor();
  const seenRunIds = new Set();
  let pending = selectedCases.filter(f=>f.lab==="attention"&&f.id==="worked");
  assert.equal(pending.length,1);
  // Optional exact-source continuation after the archived 8/20 success prefix.
  // Never manufacture new runs for reused evidence or skip on a changed source.
  if (process.env.E149_PRIOR_RUNS) {
    const raw = await readFile(process.env.E149_PRIOR_RUNS,"utf8");
    const hash = digest(raw);
    assert.equal(hash,"05f77cea1612a3ca590800f64a8ae80b370ce1e52715d352bb178ef5cce054c1","immutable prior raw ledger");
    const prior = raw.trim().split("\n").map(JSON.parse);
    assert.equal(prior.length,9);
    assert.equal(prior[8].id,"attention--worked");
    assert.equal(prior[8].passed,false);
    assert.match(prior[8].stdout,/device math function \(exp\) needs NVIDIA libdevice/);
    const reused=[];
    for (const [i,fixture] of selectedCases.slice(0,8).entries()) {
      const row=prior[i],id=fixture.lab+"--"+fixture.id,sourceHash=digest(program(fixture));
      const {oracle,observed}=expected(fixture);
      assert.ok(["mma","gemm"].includes(fixture.lab));
      assert.equal(row.id,id);
      assert.equal(row.passed,true);
      assert.equal(row.status,"Ran in GPGPU-Sim.");
      assert.equal(row.displayStatus,row.status);
      assert.equal(row.displayStdout,row.stdout);
      for(const field of ["sourceSHA256","submittedSourceSHA256","resultSourceSHA256"])assert.equal(row[field],sourceHash,id+" byte-identical source");
      assert.equal(row.caseId,caseId);
      assert.equal(row.resultCaseId,caseId);
      assert.ok(typeof row.runId==="string"&&row.runId&&!seenRunIds.has(row.runId));
      assert.equal(row.launchReport.runId,row.runId);
      assert.equal(row.launchReport.version,1);
      assert.deepEqual(row.launchReport.launches,expectedLaunches(fixture));
      assert.deepEqual(parse(row.stdout,Object.keys(observed)),row.actual);
      assert.ok(close(row.actual,observed));
      assert.equal(close(row.actual,oracle),!fixture.counterexample);
      assert.equal(row.ptxPanelMatches,true);
      seenRunIds.add(row.runId);
      reused.push({id,sourceSHA256:sourceHash,runId:row.runId});
    }
    await writeFile(resolve(outdir,"reused-prefix.json"),JSON.stringify({
      previousHead:"3043d59acfa1bcb027f57709e6d99a410318c668",
      rawEvidenceCommit:"a90079584082177b04ce2e63740273c8a816525e",rawSHA256:hash,
      classification:"Earlier actual executions verified byte-identical; not fresh runs",reused
    },null,2)+"\n",{flag:"wx"});
    pending=selectedCases.slice(8);
  }
  for (const fixture of pending) {
    const source = await readFile(process.env.E149_DIAG_SOURCE,"utf8");
    assert.equal(digest(source),"45c82809f76ab012a9c5118429a7858a5c0c0c5a2cd1e41d302ef41f9b5f78b1");
    const oracle={out:[[2,3,0.1353352832366127,531,4,1],[-1,0,0.1353352832366127,531,0,1]],shape:[2,6],dtype:"float32"};
    const observed=oracle;
    const id="attention--diagnostic";
    await writeFile(resolve(outdir,id+".py"),source,{flag:"wx"});
    const row={id,fixture,sourceSHA256:digest(source),browser:browser.version(),oracle,expectedObserved:observed};
    try {
      await editor.press("ControlOrMeta+a");
      await page.keyboard.insertText(source);
      await page.locator("#work-status").filter({hasText:"Learner work saved"}).waitFor();
      // Export uses the editor's actual current source, not our generated file.
      await page.locator("#editor-tools").evaluate(el => el.open = true);
      const [download] = await Promise.all([
        page.waitForEvent("download"), page.locator("#download-source").click()
      ]);
      const submitted = await readFile(await download.path(),"utf8");
      await page.locator("#editor-tools").evaluate(el => el.open = false);
      row.submittedSourceSHA256=digest(submitted);
      assert.equal(submitted,source,id+" exact editor source");
      const previous=await page.evaluate(readResult);
      row.previousRunId=previous?.runId ?? null;
      row.caseId=caseId;
      row.runRequested=true;
      await page.getByRole("button",{name:"Run",exact:true}).click();
      // Wait for the durable result, not an earlier visible success message.
      // Runtime-load failures are not persisted; a bounded timeout is retained
      // as a failure with the UI and last stored record captured below.
      await page.waitForFunction(currentResult,{source,previousId:row.previousRunId,caseId},{timeout:50000});
      const result=await page.evaluate(readResult);
      row.runId=result.runId;
      row.resultSourceSHA256=digest(result.source);
      row.resultCaseId=result.caseId;
      row.status=result.status;
      row.stdout=result.output;
      assert.equal(result.source,source,id+" persisted source");
      assert.equal(result.caseId,caseId,id+" persisted case");
      assert.notEqual(result.runId,row.previousRunId,id+" fresh run");
      assert.ok(!seenRunIds.has(result.runId),id+" unique run ID");
      seenRunIds.add(result.runId);
      await page.waitForFunction(({status,stdout}) =>
        document.querySelector("#run-status")?.textContent === status &&
        document.querySelector("#run-output")?.textContent === stdout,
        {status:row.status,stdout:row.stdout});
      row.displayStatus=await page.locator("#run-status").textContent();
      row.displayStdout=await page.locator("#run-output").textContent();
      assert.equal(row.displayStatus,row.status);
      assert.equal(row.displayStdout,row.stdout);
      // Preserve any emitted PTX and actual launch evidence even on an execution failure.
      row.launchReport=result.launchReport??null;
      row.expectedLaunches=expectedLaunches(fixture);
      // Capture only PTX associated with the durable current result when available.
      // The panel is also retained as display evidence, not a hardware count.
      if(["mma","gemm","attention","kv-cache"].includes(fixture.lab)){
        const ptx=typeof result.ptx==="string"?result.ptx:"";
        const shown=await page.locator("#ptx-output").textContent();
        row.ptxPanelText=shown;
        row.ptxStoredAvailable=Boolean(ptx);
        if(ptx){
          await writeFile(resolve(outdir,id+".ptx"),ptx,{flag:"wx"});
          row.ptxSHA256=digest(ptx);row.ptxPanelMatches=ptx===shown;
          row.ptxEntryParams=Array.from(ptx.matchAll(/\.entry\s+([^\s(]+)\s*\(([\s\S]*?)\)/g),
            match=>({entry:match[1],params:(match[2].match(/\.param\b/g)||[]).length}));
        }
      }
      if(fixture.probe && row.status!=="Ran in GPGPU-Sim."){
        row.classification="Capability probe returned error; investigate raw diagnostic; no support claim";
        row.passed=false;continue;
      }
      assert.equal(row.status,"Ran in GPGPU-Sim.",id+"\n"+row.stdout);
      if(["attention","kv-cache"].includes(fixture.lab)){
        assert.ok(row.ptxStoredAvailable&&row.ptxPanelMatches,id+" exact current PTX required");
        const target=fixture.lab==="attention"?"online":"decode";
        const entries=row.ptxEntryParams.filter(e=>e.entry.includes(target));
        assert.equal(entries.length,1,id+" actual PTX kernel entry");
        assert.equal(entries[0].params,fixture.lab==="attention"?30:24,id+" actual compact parameter footprint");
        assert.match(result.ptx,/\bex2\.approx(?:\.ftz)?\.f32\b/,id+" actual single-precision exponential instruction");
      }
      row.actual=parse(row.stdout,Object.keys(observed));
      assert.ok(row.launchReport,id+" launch metadata unavailable; stop and retain raw result");
      assert.equal(row.launchReport.runId,row.runId,id+" launch run identity");
      assert.equal(row.launchReport.version,1,id+" launch report schema");
      assert.deepEqual(row.launchReport.launches,row.expectedLaunches,id+" actual launch order/dimensions");
      assert.deepEqual(row.actual.shape,observed.shape);
      assert.equal(row.actual.dtype,observed.dtype);
      assert.equal(row.actual.out.length,2);
      for(let i=0;i<2;i++){
        assert.equal(row.actual.out[i].length,6);
        for(let j=0;j<6;j++){
          const a=row.actual.out[i][j],b=observed.out[i][j];
          if(j===2||j===5)assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=2e-5+2e-5*Math.abs(b),id+" exp mismatch "+JSON.stringify({actual:row.actual,observed}));
          else assert.equal(a,b,id+" exact diagnostic field "+i+","+j);
        }
      }
      row.matchesOracle=close(row.actual,oracle);
      assert.equal(row.matchesOracle,!fixture.counterexample,id);
      row.classification="Diagnostic only: all fields match; not recurrence validation";
      row.passed=true;
    } catch(error) {
      row.passed=false;
      row.error=String(error);
      // Even when no matching result was saved, retain the actual visible
      // failure and the last persisted identity. Do not attribute a stale
      // record's output to the submitted program.
      try {
        const last=await page.evaluate(readResult);
        row.lastStored=last ? {
          runId:last.runId,caseId:last.caseId,sourceSHA256:digest(last.source),
          status:last.status,stdout:last.output,
          matchesSubmitted: row.runRequested===true && last.source===source && last.caseId===caseId &&
            typeof last.runId==="string" && last.runId.length>0 && last.runId!==row.previousRunId
        } : null;
        row.failureDisplayStatus=await page.locator("#run-status").textContent({timeout:2000});
        row.failureDisplayStdout=await page.locator("#run-output").textContent({timeout:2000});
      } catch(captureError) { row.captureError=String(captureError); }
      throw error;
    } finally {
      await appendFile(records,JSON.stringify(row)+"\n");
    }
  }
  assert.deepEqual(requests,[]);
});
