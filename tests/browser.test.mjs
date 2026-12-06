import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { unzipSync } from "fflate";
import { lessons, modules } from "../src/course.mjs";
import { standaloneProgram } from "../src/host-program.mjs";
import { walkthroughs } from "../src/walkthroughs.mjs";

import { launchChromium, reviewPreparation, serveBuild, reviewStrideConfiguration } from "./browser-support.mjs";

async function runBrowser(t, viewport, exercise) {
  const url = await serveBuild(t);
  const browser = await launchChromium(t);
  const page = await browser.newPage({ viewport, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url+'#lesson/first-value');
  await exercise(page);
  assert.deepEqual(errors, []);
}

const sourceEditor = (page) => page.getByRole("textbox", { name: "Python program source" });
const editorTools = (page) => page.locator("#editor-tools > summary");

async function openLesson(page, slug) {
  await page.locator("#course-nav > summary").click();
  await page.locator(`#lesson-nav a[href="#lesson/${slug}"]`).click();
  await page.getByRole("heading", { name: lessons[slug].title, exact: true }).waitFor();
  if(slug==='grid-stride')await reviewStrideConfiguration(page);
}

async function readSource(editor) {
  await editor.press("ControlOrMeta+a");
  await editor.press("ControlOrMeta+c");
  return editor.page().evaluate(() => navigator.clipboard.readText());
}

async function replaceSource(page, editor, program) {
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText(program);
}

async function downloadFile(page, locator) {
  // Keep bulk case coverage below Chrome’s per-second download limit.
  // A fast CI runner can otherwise click dozens of exports in one second.
  const [download] = await Promise.all([page.waitForEvent("download"), locator.click({ delay: 200 })]);
  return { name: download.suggestedFilename(), contents: await readFile(await download.path()) };
}

test("course location shares the outline row across routes, sizes and themes", async (t) => {
  await runBrowser(t, { width: 1440, height: 900 }, async (page) => {
    const location = page.getByRole("navigation", { name: "Breadcrumb", exact: true });
    const trigger = page.locator("#course-nav > summary");
    const contents = page.locator("#course-contents");
    for (const module of modules) for (const slug of module.lessons) {
      await openLesson(page, slug);
      assert.equal(await location.locator('[aria-current="page"]').textContent(), lessons[slug].title);
      assert.ok((await location.textContent()).includes(module.title));
      assert.equal(await page.locator("main .breadcrumb").count(), 0);
      assert.equal(await contents.isHidden(), true);
    }
    for (const width of [390, 820, 1440]) for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((value) => document.documentElement.dataset.theme = value, theme);
      // Review the preceding, changed and following lesson introductions.
      for (const slug of ["transfers", "coalescing", "divergence"]) {
        await openLesson(page, slug);
        await trigger.focus(); await page.keyboard.press("Enter");
        await contents.waitFor({ state: "visible" });
        assert.equal(await contents.locator(".nav-group").count(), 5);
        assert.equal(await contents.locator(".nav-topic").count(), 13);
        assert.equal(await contents.locator(".lesson-link").count(), 53);
        const row = await page.locator(".course-row").boundingBox();
        const panel = await contents.boundingBox();
        const heading = await page.locator("main h1").boundingBox();
        assert.ok(panel.y >= row.y + row.height - 1);
        assert.ok(heading.y >= panel.y + panel.height - 1);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (slug === "coalescing") {
          await page.locator(".course-navigation").screenshot({ path: `test-results/course-row-${width}-${theme}.png` });
        }
        await contents.locator('a[aria-current="page"]').focus();
        await page.keyboard.press("Escape"); await contents.waitFor({ state: "hidden" });
        assert.ok(await trigger.evaluate((el) => el === document.activeElement));
        assert.ok(await trigger.evaluate((el) => el.getBoundingClientRect().top >= document.querySelector(".site-header").getBoundingClientRect().bottom));
        if (slug === "coalescing") await page.screenshot({ path: `test-results/course-start-${width}-${theme}.png` });
      }
    }
    await trigger.click(); await contents.locator('a[href="#gpu"]').click();
    await page.locator(".appendix-title").waitFor();
    assert.equal(await location.locator('[aria-current="page"]').textContent(), "Appendix A");
    await trigger.click(); await contents.locator('a[href="#compiler"]').click();
    await page.locator("#download-compiler-notebook").waitFor();
    assert.equal(await location.locator('[aria-current="page"]').textContent(), "Compiler lab");
    await trigger.click(); await contents.locator('a[href="#course"]').click();
    await page.locator(".course-modules").waitFor();
    assert.equal(await location.locator('[aria-current="page"]').textContent(), "Course outline");
  });
});

test("every case exports a CUDA notebook containing its complete program", async (t) => {
  await runBrowser(t, { width: 1200, height: 900 }, async (page) => {
    for (const [slug, lesson] of Object.entries(lessons)) {
      await openLesson(page, slug);
      assert.ok(await page.getByRole("button", { name: "Run", exact: true }).isVisible());
      const kernel = await readFile(new URL(`../src/kernels/${slug}.py`, import.meta.url), "utf8");
      const starter = standaloneProgram(kernel, lesson.cases.find(c=>c.id===lesson.defaultCaseId)??lesson.cases[0]);
      const excerpts = await page.locator(".lesson-excerpt code").allTextContents();
      if (slug === "first-value") assert.equal(await page.locator("#worked-python").textContent(),starter.trimEnd());
      else if (["divergence","reduction","histogram","scan","tiled-transpose","matmul","softmax"].includes(slug)) {
        assert.equal(await page.locator(`#${slug}-code`).textContent(),kernel.trimEnd()+"\n\n# Host launch\n"+starter.split("\n").find(line=>line.trim().startsWith("kernel[")).trim());
      } else if (slug === "vector-add") {
        const code=await page.locator("#map-code").textContent();
        assert.equal(code,kernel.trimEnd()+"\n\n# Host launch\n"+starter.split("\n").find(line=>line.trim().startsWith("kernel[")).trim());
      }
      else if (slug === "transfers") assert.equal(await page.locator("#transfer-code").textContent(),starter.trimEnd());
      else if (slug === "coalescing") {
        const code = await page.locator("#sector-code").textContent();
        assert.ok(starter.includes(code.split("\n").map(line=>"    "+line).join("\n")),slug);
      } else if (slug === "grid-stride") {
        const loop=await page.locator("#stride-code").textContent();
        assert.ok(starter.includes(loop.split("\n").map(line=>"    "+line).join("\n")),slug);
      } else if (["gather","stencil","precision","sync-debug","fusion"].includes(slug)) {
        assert.equal(await page.locator(`#${slug}-code`).textContent(), kernel.trimEnd());
      } else assert.ok(excerpts.length > 0, slug);
      for (const excerpt of excerpts) {
        const lines = excerpt.split("\n");
        const firstLine = starter.split("\n").find((line) => line.trimStart() === lines[0]);
        assert.ok(firstLine, slug);
        const indent = firstLine.match(/^ */)[0];
        assert.ok(starter.includes(lines.map((line) => line && indent + line).join("\n")), slug);
      }
      for (const [index, fixture] of lesson.cases.entries()) {
        if (lesson.cases.length > 1) await page.getByRole("combobox", { name: "Starter case", exact: true }).selectOption(String(index));
        if (["reduction","histogram","scan","tiled-transpose","matmul","softmax"].includes(slug)) {
          const program = standaloneProgram(kernel, fixture);
          const launch = program.split("\n").find(line => line.trim().startsWith("kernel[")).trim();
          assert.equal(await page.locator(`#${slug}-code`).textContent(), kernel.trimEnd()+"\n\n# Host launch\n"+launch, fixture.id);
        } else if (["gather","stencil","precision","sync-debug","fusion"].includes(slug)) {
          assert.equal(await page.locator(`#${slug}-code`).textContent(), kernel.trimEnd(), fixture.id);
        }
        const file = await downloadFile(page, page.getByRole("button", { name: "Download notebook" }));
        const notebook = JSON.parse(file.contents);
        assert.equal(file.name, `${slug}.ipynb`);
        assert.equal(notebook.metadata.accelerator, "GPU");
        assert.ok(notebook.cells[0].source.includes(fixture.label), slug);
        const program = notebook.cells.find(cell => cell.metadata.cuda_lab?.task === "exported");
        assert.equal(program.source, `%%experiment ${slug} ${fixture.id} exported\n` + standaloneProgram(kernel, fixture), slug);
        for (const other of lesson.cases) {
          assert.ok(notebook.cells.some(cell => cell.metadata.cuda_lab?.case === other.id &&
            cell.metadata.cuda_lab.task !== "exported" && cell.source.slice(cell.source.indexOf("\n")+1) === standaloneProgram(kernel,other)), other.id);
        }
      }
    }
  });
});

test("the full first program is keyboard accessible and edits reach both exports", async (t) => {
  await runBrowser(t, { width: 390, height: 850 }, async (page) => {
    const editor = sourceEditor(page);
    const starter = await readSource(editor);
    assert.match(starter, /kernel\[1, 1\]\(out\)\n    result = out\.copy_to_host\(\)/);
    await editorTools(page).press("Space");
    await page.getByRole("button", { name: "Show main()" }).press("Enter");
    assert.equal(await editor.evaluate(() => String(window.getSelection())), "def main(");

    const edited = starter.replace("out[0] = 42", "out[0] = 73")
      .replace("    return result", "    print(out_host.tolist())\n    return result");
    await replaceSource(page, editor, edited);
    assert.match(await page.locator("#worked-python").textContent(), /out\[0\] = 42/);
    await editor.press("Escape");
    await page.keyboard.press("Tab");
    assert.equal(await page.locator("#run").evaluate((button) => button === document.activeElement), true);
    const file = await downloadFile(page, page.getByRole("button", { name: "Download notebook" }));
    assert.ok(JSON.parse(file.contents).cells.some((cell) => cell.source === "%%experiment first-value one exported\n" + edited));
    await editorTools(page).click();
    const script = await downloadFile(page, page.getByRole("button", { name: "Export .py" }));
    assert.equal(script.name, "first-value.py");
    assert.equal(script.contents.toString(), edited);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  });
});

test("notebook and whole-work backup preserve independent and shared programs", async t => {
  await runBrowser(t, {width:820,height:900}, async page => {
    await openLesson(page,"softmax");
    const editor=sourceEditor(page), first=await readSource(editor);
    const edited=first.replaceAll(" - row_max)", ")").replace("    return result", "    print(result.shape)\n    return result");
    await replaceSource(page,editor,edited);
    await page.locator("#work-status").filter({hasText:"Learner work saved"}).waitFor();
    await reviewPreparation(page);
    await page.locator("#guided-task").selectOption("lane");
    const independent=(await readSource(editor)).replace("# Host code","# Separate complete program").replaceAll("from numba_cuda_mlir import cuda","from numba import cuda");
    await replaceSource(page,editor,independent);
    await page.locator("#work-status").filter({hasText:"Learner work saved"}).waitFor();
    const file=await downloadFile(page,page.locator("#download-notebook"));
    const book=JSON.parse(file.contents);
    const exported=book.cells.find(c=>c.metadata.cuda_lab?.task==="exported");
    assert.equal(exported.source,"%%experiment softmax wide-37 exported\n"+independent.replaceAll("from numba import cuda","from numba_cuda_mlir import cuda"));
    const wide=book.cells.find(c=>c.metadata.cuda_lab?.task==="lane");
    assert.ok(wide.source.includes(" - row_max)"));
    assert.ok(wide.source.includes("# Host code"));
    await editorTools(page).click();
    const backup=JSON.parse((await downloadFile(page,page.locator("#backup-work"))).contents);
    assert.equal(backup.openLesson.program,independent);
    assert.equal(backup.durable.programs.softmax[0],edited);
    assert.equal(backup.durable.programs.softmax[1],independent);
    assert.equal(await readSource(editor),independent);
  });
});

test("case changes preserve the shared kernel and the host draft for each case", async (t) => {
  await runBrowser(t, { width: 390, height: 850 }, async (page) => {
    await openLesson(page, "grid-stride");
    const input = page.getByRole("combobox", { name: "Starter case", exact: true });
    await input.selectOption("0");
    const editor = sourceEditor(page);
    const first = await readSource(editor);
    const edited = first.replace("values[i] * 2", "values[i] * 3").replace("kernel[2, 8]", "kernel[3, 4]");
    await replaceSource(page, editor, edited);
    await input.selectOption("2");
    const next = await readSource(editor);
    assert.match(next, /values\[i\] \* 3/);
    assert.match(next, /kernel\[2, 8\]\(values, out, 7\)/);
    assert.doesNotMatch(next, /kernel\[3, 4\]/);

    const newKernel = next.replace("values[i] * 3", "values[i] * 4");
    await replaceSource(page, editor, newKernel);
    await input.selectOption("0");
    const final = await readSource(editor);
    assert.match(final, /values\[i\] \* 4/);
    assert.match(final, /kernel\[3, 4\]\(values, out, 35\)/);

    await page.getByRole("textbox", { name: "Your prediction" }).fill("Block 2, Thread 0");
    await page.getByRole("checkbox", { name: "Mark lesson complete" }).check();
    await editorTools(page).click();
    await page.getByRole("button", { name: "Restore starter" }).click();
    assert.equal(await readSource(editor), first);
    await page.reload();
    await editorTools(page).click();
    await page.getByRole("button", { name: "Undo restore" }).click();
    assert.equal(await readSource(editor), final);
    assert.equal(await input.inputValue(), "0");
    assert.equal(await page.getByRole("textbox", { name: "Your prediction" }).inputValue(), "Block 2, Thread 0");
    assert.equal(await page.getByRole("checkbox", { name: "Mark lesson complete" }).isChecked(),true);
  });
});

test("kernel-only drafts reopen with main and can still be restored", async (t) => {
  await runBrowser(t, { width: 1200, height: 900 }, async (page) => {
    const oldDraft = "from numba import cuda\n\n@cuda.jit\ndef kernel(out):\n    out[0] = 21\n";
    // Seed the historical installation before the app boots. A live tab now
    // owns its own reading snapshot, so mutating storage under it is not setup.
    await page.addInitScript((source) => {
      sessionStorage.clear();
      localStorage.setItem("cuda-python-lab-v1", JSON.stringify({ drafts: { "first-value": source } }));
    }, oldDraft);
    await page.reload();
    const editor = sourceEditor(page);
    const source = await readSource(editor);
    assert.ok(source.startsWith(oldDraft));
    assert.match(source, /def main\(\):/);
    await editorTools(page).click();
    await page.getByRole("button", { name: "Restore starter" }).click();
    assert.match(await readSource(editor), /out\[0\] = 42/);
    await editorTools(page).click();
    await page.getByRole("button", { name: "Undo restore" }).click();
    assert.equal(await readSource(editor), source);
    const notebook=await downloadFile(page,page.getByRole("button",{name:"Download notebook"}));
    const program=JSON.parse(notebook.contents).cells.find(cell=>cell.metadata.cuda_lab?.task==='exported').source;
    assert.match(program,/from numba_cuda_mlir import cuda/);
    assert.doesNotMatch(program,/from numba import cuda/);
    assert.equal(await readSource(editor),source,'Export must preserve the saved legacy source');
  });
});

test("architecture walkthroughs play with captions and expose transcripts by keyboard", async (t) => {
  await runBrowser(t, { width: 390, height: 850 }, async (page) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.locator("html[data-theme=dark]").waitFor();
    for (const [slug, walkthrough] of Object.entries(walkthroughs)) {
      await openLesson(page, slug);
      await page.locator(".walkthrough > summary").press("Space");
      const video = page.locator(".walkthrough video");
      assert.equal(await video.getAttribute("aria-label"), walkthrough.title);
      await video.evaluate(async (player) => {
        player.muted = true;
        let timer;
        try {
          await Promise.race([player.play(),new Promise((_,reject)=>{
            timer=setTimeout(()=>reject(new Error(`Video did not start: ${player.error?.message??'no media error'}; readyState=${player.readyState}`)),10000);
          })]);
        } finally { clearTimeout(timer); }
      });
      await page.waitForFunction(() => {
        const player = document.querySelector(".walkthrough video");
        return player.currentTime > 0 && player.textTracks[0]?.cues?.length > 0;
      });
      assert.ok(await video.evaluate((player) => player.duration > 20));
      await video.evaluate((player) => player.pause());
      await page.locator(".walkthrough-transcript > summary").press("Space");
      for (const stage of walkthrough.stages) {
        assert.ok(await page.getByRole("heading", { name: stage.title, exact: true }).isVisible(), slug);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, slug);
    }
  });
});

test("the GPU appendix gives notebook setup, investigations and the occupancy worksheet", async (t) => {
  await runBrowser(t, { width: 1200, height: 900 }, async (page) => {
    await editorTools(page).press("Enter");
    await page.getByRole("link", { name: "GPU setup instructions" }).click();
    await page.getByRole("heading", { name: "Open and run a lab notebook" }).waitFor();
    assert.ok(await page.getByRole("link", { name: "Google Colab" }).isVisible());
    const archive = await downloadFile(page, page.getByRole("link", { name: "Download the native investigations" }));
    const files = unzipSync(new Uint8Array(archive.contents));
    assert.ok(files["profile_workloads.py"]);
    assert.ok(files["kernels/softmax.py"]);
    assert.ok(files["requirements.txt"]);
    assert.ok(files["debug_workloads.py"]);
    assert.match(new TextDecoder().decode(files["INVESTIGATIONS.md"]), /Profiling capstone/);
    assert.match(await page.locator("#resource-result").textContent(), /8 resident blocks · 16 of 64 warps · 25%/);
    await page.getByLabel("Threads per block", { exact: true }).selectOption("256");
    assert.match(await page.locator("#resource-result").textContent(), /6 resident blocks · 48 of 64 warps · 75%/);
  });
});


test("optional compiler lab exports an MLIR notebook and names the quantities to compare",async t=>{
  await runBrowser(t,{width:390,height:850},async page=>{
    await page.evaluate(()=>location.hash='compiler');
    await page.getByRole('heading',{name:'What happens at the first launch?',exact:true}).waitFor();
    assert.match(await page.locator('main').textContent(),/first_launch_ms/);
    assert.match(await page.locator('main').textContent(),/signatures_after/);
    const download=await downloadFile(page,page.locator('#download-compiler-notebook'));
    const notebook=JSON.parse(download.contents);
    assert.ok(notebook.cells.some(cell=>cell.source.includes('numba-cuda-mlir[cu12]==0.6.0')));
    assert.ok(notebook.cells.some(cell=>cell.cell_type==='code'&&cell.source.includes('first_launch_ms =')));
    assert.ok(notebook.cells.some(cell=>cell.source.includes('does not isolate compiler time')));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  });
});
