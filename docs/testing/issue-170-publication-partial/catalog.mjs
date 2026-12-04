import * as c from './dist/releases/73a90fbe9e24f78d60de0d48fad2310deaa8c8e27af9c12406613b7b48c8ef29/course.mjs';
import * as m from './dist/releases/73a90fbe9e24f78d60de0d48fad2310deaa8c8e27af9c12406613b7b48c8ef29/mastery-catalog.mjs';
import assert from 'node:assert/strict';
const catalogs=Object.entries(m).filter(([k])=>k.endsWith('Lessons'));const routes=[...Object.keys(c.lessons),...catalogs.flatMap(([k,v])=>Object.keys(v))];assert.equal(routes.length,53);assert.equal(new Set(routes).size,53);assert.equal(Object.keys(m.distributedLessons).length,4);console.log(JSON.stringify({routes,distributed:Object.keys(m.distributedLessons)},null,2));
