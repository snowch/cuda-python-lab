import {test} from "node:test";
import {chapters} from "./chapters.mjs";
import {runChecks} from "./oracle-checks.mjs";
test("independent advanced performance fixtures",()=>{for(const record of runChecks(chapters))console.log(JSON.stringify(record));});
