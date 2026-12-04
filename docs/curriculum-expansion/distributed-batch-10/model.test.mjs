import assert from "node:assert/strict";
import {test} from "node:test";
import {oracle} from "./oracle-checks.mjs";
import * as P from "./partition.mjs";
import * as T from "./topology.mjs";
import * as C from "./collectives.mjs";
import * as S from "./scaling.mjs";
test("independent numerical and assessment oracle",()=>{const rows=oracle(P,T,C,S);console.log(JSON.stringify(rows));assert.deepEqual(rows.filter(r=>!r.pass),[]);});
