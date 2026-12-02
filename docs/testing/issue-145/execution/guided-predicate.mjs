// Runs the staged full programs inside the existing production editor and actual
// WASM compiler/simulator. No fake executor, shared source or production edits.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile, appendFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";
import { launchChromium, serveBuild } from "/workspace/cuda145-a/tests/browser-support.mjs";
import { cases, expected, program, probes } from "/workspace/cuda145-a/docs/curriculum-expansion/performance-batch-5/chapters.mjs";

const digest = text => createHash("sha256").update(text).digest("hex");
const outdir = process.env.E145_EVIDENCE;
if (!outdir) throw Error("Set E145_EVIDENCE to a new external directory");
const records = resolve(outdir,"runs.jsonl");
const selectedCases=[{...cases.find(f=>f.lab==="primitives"&&f.id==="partial"),id:"predicate-edit",values:[3,1,7,2]}];
assert.equal(selectedCases.length,1);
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

test("E145 D-authorized supplemental guided predicate edit: actual WASM", {timeout: 900000}, async t => {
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
  for (const fixture of selectedCases) {
    const source = program(fixture);
    const {oracle, observed}=expected(fixture);
    const id=fixture.lab+"--"+fixture.id;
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
      if(fixture.probe && row.status!=="Ran in GPGPU-Sim."){
        row.classification="Capability probe returned error; investigate raw diagnostic; no support claim";
        row.passed=false;continue;
      }
      assert.equal(row.status,"Ran in GPGPU-Sim.",id+"\n"+row.stdout);
      row.actual=parse(row.stdout,Object.keys(observed));
      row.launchReport=result.launchReport??null;
      // Capture only PTX associated with the durable current result when available.
      // The panel is also retained as display evidence, not a hardware count.
      if(["registers","roofline"].includes(fixture.lab)){
        const ptx=typeof result.ptx==="string"?result.ptx:"";
        const shown=await page.locator("#ptx-output").textContent();
        row.ptxPanelText=shown;
        row.ptxStoredAvailable=Boolean(ptx);
        if(ptx){
          await writeFile(resolve(outdir,id+".ptx"),ptx,{flag:"wx"});
          row.ptxSHA256=digest(ptx);row.ptxPanelMatches=ptx===shown;
        }
      }
      assert.deepEqual(row.actual,observed,id);
      row.matchesOracle=JSON.stringify(row.actual)===JSON.stringify(oracle);
      assert.equal(row.matchesOracle,!fixture.counterexample,id);
      row.classification=fixture.probe?"Capability probe passed for this exact source":fixture.counterexample?"safe counterexample":"reference match";
      row.passed=true;
      assert.deepEqual(row.actual,{out:[11,3],shape:[2],dtype:"int32"});
      await page.locator("#run-output").scrollIntoViewIfNeeded();
      await page.screenshot({path:resolve(outdir,"predicate-edit-console.png")});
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
