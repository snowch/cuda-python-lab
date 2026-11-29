import assert from 'node:assert/strict';
import {launchChromium,serveBuild} from '../../../../tests/browser-support.mjs';

const cleanup=[],t={after:fn=>cleanup.unshift(fn),diagnostic:console.log};
try {
  const browser=await launchChromium(t),url=await serveBuild(t);
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(url+'#lesson/transfers');
  await page.locator('#transfer-policy').selectOption('every');
  await page.locator('#transfer-launches').selectOption('3');
  const preview=page.locator('#transfer-preview');
  assert.match(await preview.innerText(),/print\("out =", result\.tolist\(\)\)\n    print\("logical bytes =", upload_bytes, download_bytes\)\n    return result$/);
  await preview.screenshot({path:process.argv[2],type:'jpeg',quality:84});
}finally{for(const close of cleanup)await close();}
