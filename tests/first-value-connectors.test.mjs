import assert from 'node:assert/strict';
import test from 'node:test';
import {launchChromium,serveBuild} from './browser-support.mjs';
import {inspectConnectors} from './diagram-geometry.mjs';

// Diagram frames group the teaching objects. Connectors may cross frame edges
// when entering or leaving a component. Only these endpoint segments may touch
// individual object cards. Labels and independent connectors have no exceptions.
const endpointObjects = {
  4:{data:[null,'out_host']},
  5:{data:['out_host','out']},
  6:{code:[null,'Compiled kernel']},
  7:{code:['Compiled kernel','Loaded kernel']},
  9:{code:['Loaded kernel',null],data:[null,'out']},
  10:{data:['out','result']},
  11:{data:['result',null]},
};

test('first-value connectors clear one another, arrowheads, labels and unrelated objects at every stage',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  for(const width of [320,390,820,1440]) for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:1000},colorScheme:theme});
    await page.goto(url+'#lesson/first-value');
    const diagram=page.locator('#worked-architecture svg:visible');
    const next=page.locator('#walkthrough [data-next]');
    await diagram.waitFor();
    assert.equal(await diagram.getAttribute('class'),width<=520?'diagram-phone':'diagram-wide');
    for(let stage=1;stage<=11;stage++){
      const result=await inspectConnectors(diagram,endpointObjects[stage] ?? {});
      assert.equal(result.connectors,stage<4?0:stage===9?2:1);
      assert.deepEqual(result.issues,[],width+' '+theme+', stage '+stage+' '+JSON.stringify(result));
      if(stage===9){
        t.diagnostic(width+' '+theme+' '+JSON.stringify(result.clearances));
        if(width===820 && theme==='light'){
          // These are the deployed paths reported crowding each other on the
          // owner's tablet. The widened spacing assertion must reject them.
          const code=diagram.locator('path.flow.code'), data=diagram.locator('path.flow.data');
          const correct=await Promise.all([code.getAttribute('d'),data.getAttribute('d')]);
          await code.evaluate(el=>el.setAttribute('d','M491 116 H501 V76 H493'));
          await data.evaluate(el=>el.setAttribute('d','M490 83 H503 V192 H492'));
          const old=await inspectConnectors(diagram,endpointObjects[stage]);
          assert.ok(old.issues.some(message=>message.startsWith('code/data connector clearance')),JSON.stringify(old));
          t.diagnostic('Prior wide route '+JSON.stringify(old.clearances));
          await code.evaluate((el,d)=>el.setAttribute('d',d),correct[0]);
          await data.evaluate((el,d)=>el.setAttribute('d',d),correct[1]);
        }
      }
      if(stage<11) await next.press('Enter');
    }
    await page.close();
  }
});
