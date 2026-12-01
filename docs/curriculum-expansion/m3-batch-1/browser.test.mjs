// Runs the staged full programs inside the existing production editor and actual
// WASM compiler/simulator. No fake executor, shared source or production edits.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile, appendFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";
import { launchChromium, serveBuild } from "../../../tests/browser-support.mjs";
import { cases, expected, program } from "./cases.mjs";

const digest = text => createHash("sha256").update(text).digest("hex");
const outdir = process.env.E120_EVIDENCE;
if (!outdir) throw Error("Set E120_EVIDENCE to a new external directory");
const records = resolve(outdir,"runs.jsonl");
const display = /Ran in GPGPU-Sim|Execution stopped|Code runner files|too long|Could not|without a CUDA launch|error/i;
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

test("E120 staged programs: actual WASM, independent correctness and safe counterexamples", {timeout: 360000}, async t => {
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
  for (const fixture of cases) {
    const source = program(await readFile(new URL(fixture.lab+".py", import.meta.url),"utf8"),fixture);
    const {oracle, observed}=expected(fixture);
    const id=fixture.lab+"--"+fixture.id;
    await writeFile(resolve(outdir,id+".py"),source,{flag:"wx"});
    const row={id,fixture,sourceSHA256:digest(source),browser:browser.version(),oracle,expectedObserved:observed};
    try {
      await editor.press("ControlOrMeta+a");
      await page.keyboard.insertText(source);
      await page.getByRole("button",{name:"Run",exact:true}).click();
      await page.locator("#run-status").filter({hasText:display}).waitFor({timeout:50000});
      row.status=await page.locator("#run-status").textContent();
      row.stdout=await page.locator("#run-output").textContent();
      assert.equal(row.status,"Ran in GPGPU-Sim.",id+"\n"+row.stdout);
      row.actual=parse(row.stdout,Object.keys(observed));
      assert.deepEqual(row.actual,observed,id);
      row.matchesOracle=JSON.stringify(row.actual)===JSON.stringify(oracle);
      assert.equal(row.matchesOracle,!fixture.counterexample,id);
      row.classification=fixture.masked?"masked value check (not proof of coverage)":fixture.counterexample?"safe counterexample":"reference match";
      row.passed=true;
    } catch(error) {
      row.passed=false;
      row.error=String(error);
      throw error;
    } finally {
      await appendFile(records,JSON.stringify(row)+"\n");
    }
  }
  assert.deepEqual(requests,[]);
});
