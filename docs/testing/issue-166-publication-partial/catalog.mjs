import * as c from './dist/releases/287952ef59a8b91baac3eb41f8f8df556d9871892b70bc2bb7716bec678aa81a/course.mjs';
import * as m from './dist/releases/287952ef59a8b91baac3eb41f8f8df556d9871892b70bc2bb7716bec678aa81a/mastery-catalog.mjs';
import assert from 'node:assert/strict';
const catalogs=Object.entries(m).filter(([k])=>k.endsWith('Lessons'));const routes=[...Object.keys(c.lessons),...catalogs.flatMap(([k,v])=>Object.keys(v))];assert.equal(routes.length,49);assert.equal(new Set(routes).size,49);assert.equal(Object.keys(m.jetsonLessons).length,4);console.log(JSON.stringify({routes,jetson:Object.keys(m.jetsonLessons)},null,2));
