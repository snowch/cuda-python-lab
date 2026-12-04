import {test} from "node:test";
import assert from "node:assert/strict";
import {chapters} from "./chapters.mjs";
import {runChecks} from "./oracle-checks.mjs";
test("Independent hand-derived numerical and challenge fixtures",()=>{const rows=runChecks(chapters);assert.ok(rows.length>=100);console.log(JSON.stringify(rows));});
