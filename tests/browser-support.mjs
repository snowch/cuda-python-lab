import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright-core";

const dist = new URL("../dist/", import.meta.url);
const mime = new Map([
  ["html", "text/html"], ["css", "text/css"], ["js", "text/javascript"], ["mjs", "text/javascript"],
  ["json", "application/json"], ["wasm", "application/wasm"],
  ["mp4", "video/mp4"], ["vtt", "text/vtt"], ["webp", "image/webp"],
]);

export async function serveBuild(t, {directory=dist,prefix="/"}={}) {
  const server = createServer(async (request, response) => {
    if (request.method !== "GET") {
      response.writeHead(405).end();
      return;
    }
    try {
      const pathname=new URL(request.url,"http://localhost").pathname;
      if(!pathname.startsWith(prefix)) {response.writeHead(404).end();return;}
      const path = pathname.slice(prefix.length) || "index.html";
      const contents = await readFile(new URL(path,typeof directory==="function"?directory():directory));
      response.setHeader("Content-Type", mime.get(path.split(".").at(-1)) ?? "application/octet-stream");
      response.end(contents);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}${prefix}`;
}

export async function launchChromium(t) {
  // Use the installed Playwright browser, rather than an unrelated CI image browser.
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const browser = await chromium.launch({ executablePath, channel: executablePath ? undefined : "chromium" });
  t.diagnostic(`Browser: ${browser.version()}`);
  t.after(() => browser.close());
  return browser;
}

export async function reviewPreparation(page) {
  const panel=page.locator('#program-options');
  if (!await panel.evaluate(element=>element.open)) await panel.locator(':scope > summary').click();
}

// Deliberately keep a write transaction open until the test releases it.
export async function holdTransaction(page) {
  await page.evaluate(() => new Promise(held => {
    const request = indexedDB.open('cuda-python-lab-work', 1);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('work', 'readwrite');
      tx.oncomplete = () => db.close();
      let holding = true;
      function keepBusy() {
        tx.objectStore('work').get('current').onsuccess = () => {
          held();
          if (holding) keepBusy();
        };
      }
      window.releaseSaveLock = () => { holding = false; };
      keepBusy();
    };
  }));
}

// Foundation configuration is optional in the teaching path. Tests that
// exercise the unchanged advanced fixtures explicitly reveal their controls.
export async function reviewStrideConfiguration(page,legacy=false) {
  if(!await page.locator('#stride-more-config').count()){await page.evaluate(()=>location.hash='investigate/grid-stride');await page.locator('#stride-more-config').waitFor({state:'attached'});}
  const panel=page.locator('#stride-more-config');
  const parent=page.locator('#program-options');
  if(await panel.evaluate(el=>el.closest('#program-options')!==null)&&!await parent.evaluate(el=>el.open))await parent.locator(':scope > summary').click();
  if(!await panel.evaluate(el=>el.open))await panel.locator('summary').first().click();
  if(legacy && await page.locator('#case').inputValue()==='3')await page.locator('#case').selectOption('0');
}
export const memorySlugs = ["transfers","coalescing","divergence","reduction","histogram","scan","tiled-transpose","matmul","softmax","gather","stencil","precision","sync-debug","fusion"];
export async function selectMemoryCase(page,index) {
  const slug=page.url().split('/').at(-1);
  const input=page.locator('#case');
  await input.waitFor({state:'attached'});
  if(Number(await input.inputValue())===index)return;
  if(!page.url().includes('#investigate/')){
    await page.evaluate(slug=>location.hash='investigate/'+slug,slug);
    await page.locator('.memory-investigation-return').waitFor();
  }
  if(Number(await input.inputValue())===index)return;
  const tools=page.locator('#editor-tools');
  if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
  await page.locator('#memory-saved-case[data-case="'+index+'"],#parallel-saved-cases [data-case="'+index+'"]').click();
  await page.waitForFunction(index=>Number(document.querySelector('#case').value)===index,index);
}
export async function selectStarterCase(page,index) {
  if(memorySlugs.includes(page.url().split('/').at(-1)))return selectMemoryCase(page,index);
  if(/(?:lesson|investigate)\/grid-stride$/.test(page.url()))await reviewStrideConfiguration(page);
  await page.locator('#case').selectOption(String(index));
}
export async function reviewMapperConfiguration(page) {
  if(!await page.locator('#map-more-config').count()){await page.evaluate(()=>location.hash='investigate/vector-add');await page.locator('#map-more-config').waitFor({state:'attached'});}
  const panel=page.locator('#map-more-config');
  if(!await panel.evaluate(el=>el.open))await panel.locator('summary').first().click();
}

// The foundation launch buttons now prepare directly; optional input edits still use Apply.
export async function chooseMapperLaunch(page,label) {
  const button=page.locator('[data-prepare-launch="'+label+'"]');
  await button.click();
  await page.waitForFunction(label=>document.querySelector('[data-prepare-launch="'+label+'"]')?.getAttribute('aria-pressed')==='true',label);
  // Wait for the transactional preparation to settle before making another edit.
  await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
}

// The six promoted lessons retain their original checked calculation cases
// under the investigation route. Old model-specific tests target that route.
export function modelLessonHash(slug){
 return '#'+(['mastery-inference-accounting','mastery-inference-capstone','jetson-power','distributed-partition','distributed-topology','distributed-collectives','distributed-scaling'].includes(slug)?'investigate/':'lesson/')+slug;
}
