import assert from 'node:assert/strict';
import test from 'node:test';
import {launchChromium,serveBuild} from './browser-support.mjs';

// The static architecture has three horizontal connections, each with a CSS
// triangular arrowhead, and a separate vertical write operation. Endpoints
// are specific component/array rows, not arbitrary labels in a table.
test('first-value connectors clear unrelated objects, labels and arrowheads at all sizes',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:1000},colorScheme:theme});
    await page.goto(url+'#lesson/first-value');
    const diagram=page.locator('.rel-host-device');
    await diagram.waitFor();
    const issues=await diagram.evaluate(root=>{
      const errs=[],box=e=>e.getBoundingClientRect(),bounds=box(root),items=[...root.querySelectorAll('.rel-entity,.rel-array')];
      const links=[...root.querySelectorAll('.rel-link')],paths=[];
      for(const link of links){
        const row=link.style.gridRow,host=items.find(e=>e.style.gridRow===row&&e.classList.contains('host')),
          device=items.find(e=>e.style.gridRow===row&&e.classList.contains('device'));
        const shaft=box(link.querySelector('.rel-shaft')),label=box(link.querySelector('span'));
        const left=box(host),right=box(device),y=shaft.top+shaft.height/2;
        const head={left:link.classList.contains('left')?shaft.left-1:shaft.right-6,
          right:link.classList.contains('left')?shaft.left+6:shaft.right+1,top:y-5,bottom:y+5};
        paths.push({top:head.top,bottom:head.bottom});
        if(label.bottom>head.top-1)errs.push('Label collides with arrow: '+link.textContent);
        if(head.left<bounds.left||head.right>bounds.right||head.top<bounds.top||head.bottom>bounds.bottom)errs.push('Clipped arrowhead');
        if(y<left.top||y>left.bottom||y<right.top||y>right.bottom)errs.push('Connector misses row');
        if(Math.abs(shaft.left-left.right)>5||Math.abs(shaft.right-right.left)>5)errs.push('Connector misses horizontal endpoint: '+link.textContent);
        for(const el of items)if(el!==host&&el!==device){
          const b=box(el);
          if(b.left<shaft.right&&b.right>shaft.left&&b.top<head.bottom&&b.bottom>head.top)errs.push('Connector crosses unrelated object');
        }
      }
      for(let i=1;i<paths.length;i++)if(paths[i-1].bottom>paths[i].top)errs.push('Connectors overlap');
      const write=box(root.querySelector('.rel-write')),thread=box(root.querySelector('.rel-entity.device')),mem=box(root.querySelector('.rel-memory.device'));
      if(write.top<thread.bottom||write.bottom>mem.top+1)errs.push('Write overlaps thread or device-memory boundary');
      return {errs,links:links.map(l=>({label:l.innerText,direction:l.classList.contains('left')?'left':'right'}))};
    });
    assert.deepEqual(issues.errs,[],width+' '+theme);
    assert.deepEqual(issues.links,[{label:'Launch',direction:'right'},{label:'Copy data',direction:'right'},{label:'Copy back',direction:'left'}]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    await page.close();
  }
});
