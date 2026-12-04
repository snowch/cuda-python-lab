import test from 'node:test';
import assert from 'node:assert/strict';
import {serveBuild,launchChromium} from './browser-support.mjs';
test('Start learning reaches a genuine first-value run and an edited result', {timeout:120000}, async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t);
 const page=await browser.newPage({viewport:{width:390,height:850}});
 await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 await page.goto(base+'#course');await page.getByRole('link',{name:'Start learning',exact:true}).click();
 const editor=page.getByRole('textbox',{name:'Python program source'});
 await editor.waitFor();
 const run=async expected=>{
   await page.getByRole('button',{name:'Run',exact:true}).click();
   await page.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:50000});
   await page.waitForFunction(value=>document.querySelector('#run-output')?.textContent===value,expected);
   assert.equal(await page.locator('#run-output').textContent(),expected);t.diagnostic(expected);
 };
 await run('out = [42.0]');
 const text=await editor.innerText();
 await editor.press('ControlOrMeta+a');await page.keyboard.insertText(text.replace('42','73'));
 await run('out = [73.0]');
});
