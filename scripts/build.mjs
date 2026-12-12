import {addCalculationExperiments} from '../src/calculation-experiments.mjs';
import {buildDistributedCatalog} from '../src/mastery-distributed.mjs';
import {buildJetsonCatalog} from '../src/mastery-jetson.mjs';
import {buildInferenceCatalog} from '../src/mastery-inference.mjs';
import {buildAdvancedCatalog} from '../src/mastery-advanced.mjs';
import { cp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";
import { strToU8, unzipSync, zipSync } from "fflate";
import { execFileSync } from "node:child_process";
import { buildOffline } from "./offline.mjs";
import {retainPublishedReleases} from './retain-releases.mjs';
import { lessons, modules } from "../src/course.mjs";
import {courseStructure} from "../src/course-structure.mjs";
import {buildMasteryCatalog} from "../src/mastery-catalog-build.mjs";
import {buildAICatalog} from "../src/mastery-ai.mjs";
import {buildPerformanceCatalog} from "../src/mastery-performance.mjs";
import {buildArchitectureCatalog} from "../src/mastery-architecture.mjs";

const root = new URL("../", import.meta.url);
const src = new URL("src/", root);
const dist = new URL("dist/", root);
const vendor = new URL("vendor/", root);
const pyodide = new URL("node_modules/pyodide/", root);
// ZIP timestamps must not invalidate unchanged compiler files after deployment.
const archiveOptions={mtime:new Date(1980,0,1)};

await rm(dist, {recursive:true, force:true});
for (const directory of ["", "gpu/", "runtime/"]) {
  await mkdir(new URL(directory, dist), { recursive: true });
}
await Promise.all(
  ["index.html", "app.mjs", "course-structure.mjs", "mastery.mjs", "mastery-extension.mjs", "mastery-cooperative.mjs", "mastery-architecture.mjs", "mastery-performance.mjs", "mastery-ai.mjs", "mastery-advanced.mjs", "mastery-inference.mjs", "mastery-jetson.mjs", "mastery-distributed.mjs", "distributed-partition.mjs", "distributed-topology.mjs", "distributed-collectives.mjs", "distributed-scaling.mjs", "jetson-memory.mjs", "jetson-power.mjs", "jetson-inference.mjs", "jetson-capstone.mjs", "inference-quantisation.mjs", "inference-accounting.mjs", "inference-moe.mjs", "inference-capstone.mjs", "advanced-instructions.mjs", "advanced-atomic.mjs", "advanced-lifetimes.mjs", "advanced-graphs.mjs", "ai-mma.mjs", "ai-gemm.mjs", "ai-attention.mjs", "ai-kv-cache.mjs", "ai-routing.mjs", "performance-registers.mjs", "performance-primitives.mjs", "performance-streams.mjs", "performance-benchmark.mjs", "performance-roofline.mjs", "architecture-warp.mjs", "architecture-cache.mjs", "architecture-mixed.mjs", "styles.css", "runtime-recovery.mjs", "runtime-recovery.css", "home-architecture.mjs", "home-architecture.css", "course.mjs", "diagrams.mjs", "host-program.mjs", "notebook.mjs", "walkthroughs.mjs",
    "code-runner.mjs", "code-runner-host.mjs", "code-runner-settings.mjs", "code-runner.css", "app-status.css", "offline.mjs", "header-controls.mjs", "header-controls.LICENSE.txt", "release-contract.mjs", "release-metadata.mjs", "media-range.mjs", "experiment-state.mjs", "learner-work.mjs", "saved-version.mjs", "guided-experiments.mjs", "guided-panel.mjs", "page-toc.mjs", "code-notes.mjs", "thread-map-model.mjs", "thread-mapper.mjs", "cuda-inspector.mjs", "launch-observation.mjs", "execution-trace.mjs", "execution-timeline.mjs", "execution-timeline.css", "grid-stride-model.mjs", "grid-stride-map.mjs", "divergence-model.mjs", "reduction-model.mjs", "reduction-trace.mjs", "histogram-model.mjs", "histogram.mjs", "scan-model.mjs", "scan-trace.mjs", "tiled-transpose-model.mjs", "tiled-transpose.mjs", "matmul-model.mjs", "matmul-trace.mjs", "softmax-model.mjs", "softmax-trace.mjs", "gather-model.mjs", "gather-trace.mjs", "fusion-trace.mjs", "stencil-model.mjs", "stencil-trace.mjs", "precision-model.mjs", "precision-trace.mjs", "sync-debug-model.mjs", "sync-debug-trace.mjs", "coalescing-model.mjs", "transfer-model.mjs", "first-value-model.mjs", "first-value-trace.mjs", "first-value.css", "foundation-relationships.mjs", "foundation-relationships.css", "memory-execution-review.mjs", "memory-investigations.mjs", "memory-execution-review.css", "parallel-patterns-review.mjs", "parallel-patterns-review.css", "reuse-review.mjs", "reuse-review.css", "design-review.mjs", "design-review.css", "practice-review.css", "practice-review-model.mjs", "practice-relationships.mjs", "calculation-experiments.mjs", "cpu-runner.py", "step-controller.mjs", "visual-selection.mjs", "source-migration.mjs", "compiler-lab.mjs", "material-symbols.mjs", "material-symbols.css", "lesson-resources.mjs", "media-durations.mjs", "browser-runner.mjs", "run-worker.mjs", "wasm-compiler.mjs", "wasm-numba.py", "gpgpu-device.mjs", "peer-transport.mjs", "runner_host.py"]
    .map((name) => cp(new URL(name, src), new URL(name, dist))),
);
await cp(new URL("../docs/curriculum-expansion/m3-batch-3/budget.mjs",import.meta.url),new URL("mastery-budget.mjs",dist));
for(const name of ["chapters","warp","cache","mixed"]){
  await cp(new URL("../docs/curriculum-expansion/architecture-batch-4/"+name+".mjs",import.meta.url),new URL(name==="chapters"?"architecture-model.mjs":name+".mjs",dist));
}
await cp(new URL("fonts/",src),new URL("fonts/",dist),{recursive:true});
await cp(new URL("icons/",src),new URL("icons/",dist),{recursive:true});
await cp(new URL("media/", src), new URL("media/", dist), { recursive: true });

const runtime = new URL("runtime/", dist);
const lock = JSON.parse(await readFile(new URL("pyodide-lock.json", pyodide), "utf8"));
async function checkedAsset(name, hash, compressed = false) {
  const raw = await readFile(new URL(name, vendor));
  const bytes = compressed ? gunzipSync(raw) : raw;
  if (createHash("sha256").update(bytes).digest("hex") !== hash) throw new Error(`Unexpected checksum for ${name}.`);
  return bytes;
}
const numpy = lock.packages.numpy;
const numbaWheel = "numba-0.68.1-cp312-cp312-pyodide_2024_0_wasm32.whl";
const [simulatorJS, simulatorWasm, numpyWheel, numba, llvmlite, nvptxJS, nvptxWasm, binding] = await Promise.all([
  checkedAsset("gpgpu-sim.js.gz", "2925fb8756c4fa474af4b52c62895b424e11e4dfe81e1dcdc5a86026003f73d2", true),
  checkedAsset("gpgpu-sim.wasm.gz", "8d8acb7f2d3ae145f9675a81456500da9f9479cb587bd21a023591b0ec0f642f", true),
  checkedAsset(numpy.file_name, numpy.sha256),
  checkedAsset(numbaWheel, "918de23b33f1afffefe3ac47fd01eb91579709e6bec92c343a3f182710ecd893"),
  checkedAsset("llvmlite-ir.zip", "7c1ba9d86b05da3e6c9961662acb1ec8453901fea5f0168c6a2e6c157aa3a402"),
  checkedAsset("nvptx.js.gz", "f92127b1a7ece5a3d2d7c60c3898747f48ab16bd826f2bd3a81b12785feeea5a", true),
  checkedAsset("nvptx.wasm.gz", "b0f8b20f9c9500cade2afd7925235323232f12ed821de8e0c328407c2e4f2f00", true),
  readFile(new URL("wasm-llvm-binding.py", src)),
]);
const factory = "async function createModuleSimulator(";
const instantiate = "wasmExports = await (createWasm());";
const glue = simulatorJS.toString();
if (!glue.includes(factory) || !glue.includes(instantiate)) throw new Error("Unexpected GPGPU-Sim factory.");
// The worker compiles the Wasm module once, then instantiates a fresh device
// synchronously when Python launches a kernel from a different PTX module.
const simulator = glue.replace(factory, "function createModuleSimulator(")
  .replace(instantiate, `wasmExports = new WebAssembly.Instance(Module.wasmModule, getWasmImports()).exports;
assignWasmExports(wasmExports);
updateMemoryViews();`);
await Promise.all([
  ...["pyodide.mjs", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"].map((name) =>
    cp(new URL(name, pyodide), new URL(name, runtime))),
  writeFile(new URL("gpgpu-sim.mjs", runtime), simulator + "\nexport default createModuleSimulator;\n"),
  writeFile(new URL("gpgpu-sim.wasm", runtime), simulatorWasm),
  writeFile(new URL("nvptx.mjs", runtime), nvptxJS.toString() + "\nexport default createNvptxCompiler;\n"),
  writeFile(new URL("nvptx.wasm", runtime), nvptxWasm),
  writeFile(new URL(numbaWheel, runtime), numba),
  writeFile(new URL("llvmlite.zip", runtime), zipSync({
    ...unzipSync(llvmlite),
    "llvmlite/binding/__init__.py": binding,
  },archiveOptions)),
  writeFile(new URL(numpy.file_name, runtime), numpyWheel),
  cp(new URL("compiler/compile_kernel.py", root), new URL("compile_kernel.py", dist)),
  cp(new URL("pyodide-LICENSE.txt", vendor), new URL("pyodide-LICENSE.txt", runtime)),
  cp(new URL("gpgpu-sim-LICENSE.txt", vendor), new URL("gpgpu-sim-LICENSE.txt", runtime)),
]);
// Pyodide 0.27 retries missing local packages on a CDN by default. The pinned
// loader must keep recovery inside the same immutable local runtime directory.
const pyodideLoaderURL = new URL("pyodide.mjs", runtime);
const pyodideLoader = await readFile(pyodideLoaderURL, "utf8");
const externalFallback = 'n.setCdnUrl(`https://cdn.jsdelivr.net/pyodide/v${d.version}/full/`)';
if (pyodideLoader.split(externalFallback).length !== 2) throw new Error("Review changed Pyodide fallback before publishing.");
await writeFile(pyodideLoaderURL, pyodideLoader.replace(externalFallback, "n.setCdnUrl(r.indexURL)"));
const editorBuild = await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: [fileURLToPath(new URL("editor.mjs", src))],
  outfile: fileURLToPath(new URL("editor.mjs", dist)),
  bundle: true,
  format: "esm",
  minify: true,
  legalComments: "linked",
  banner: { js: "/*! Bundled license notices: editor.LICENSE.txt */" },
  metafile: true,
});
const editorPackages = new Set(Object.keys(editorBuild.metafile.inputs)
  .flatMap((file) => {
    const dependency = file.match(/^(.+\/)?node_modules\/(@[^/]+\/[^/]+|[^/]+)\//);
    return dependency ? [dependency[0]] : [];
  }));
const licenses = await Promise.all([...editorPackages].sort().map(async (directory) =>
  directory + "\n" + (await readFile(new URL(directory + "LICENSE", root), "utf8")).trim(),
));
await writeFile(new URL("editor.LICENSE.txt", dist), licenses.join("\n\n") + "\n");

const slugs = modules.flatMap((module) => module.lessons);
if (new Set(slugs).size !== slugs.length || slugs.length !== Object.keys(lessons).length) {
  throw new Error("Each course lesson must appear in exactly one module.");
}
const notebookRuntime = await readFile(new URL("notebook-runtime.py",src), "utf8");
await writeFile(new URL("notebook-support.mjs",dist), "export default " + JSON.stringify(notebookRuntime) + ";\n");
const starters = Object.fromEntries(await Promise.all(slugs.filter(slug=>lessons[slug].cases.length).map(async (slug) => [
  slug, await readFile(new URL(`kernels/${slug}.py`, src), "utf8"),
])));
for(const name of ["chapters","registers","primitives","streams","benchmark","roofline"]){
  await cp(new URL("../docs/curriculum-expansion/performance-batch-5/"+name+".mjs",import.meta.url),new URL(name==="chapters"?"performance-model.mjs":name+".mjs",dist));
}
await cp(new URL("../docs/curriculum-expansion/performance-batch-5/native-measure.py",import.meta.url),new URL("gpu/native-measure.py",dist));
await mkdir(new URL("ai-stage/",dist),{recursive:true});
for(const name of ["chapters","common","mma","gemm","attention","kv-cache","routing"]){
 await cp(new URL("../docs/curriculum-expansion/ai-kernel-batch-6/"+name+".mjs",import.meta.url),new URL("ai-stage/"+name+".mjs",dist));
}
await writeFile(new URL("ai-model.mjs",dist),'export * from "./ai-stage/chapters.mjs";\n');
await cp(new URL("../docs/curriculum-expansion/ai-kernel-batch-6/native-gemm.py",import.meta.url),new URL("gpu/native-gemm.py",dist));
await mkdir(new URL('advanced-stage/',dist),{recursive:true});
for(const name of ['chapters','instructions','atomic-ordering','lifetimes','graphs'])await cp(new URL('../docs/curriculum-expansion/advanced-performance-batch-7/'+name+'.mjs',import.meta.url),new URL('advanced-stage/'+name+'.mjs',dist));
await writeFile(new URL('advanced-model.mjs',dist),'export * from "./advanced-stage/chapters.mjs";\n');
const advancedLessons=buildAdvancedCatalog();
const advancedModule={title:'Advanced performance engineering',description:'Four lessons: instruction dependencies, atomic publication, lifetimes and graph replay. Two scalar functional labs; atomic and graph models are calculated-only.',lessons:Object.keys(advancedLessons)};
await mkdir(new URL('inference-stage/',dist),{recursive:true});
for(const name of ['chapters','quantisation','inference','moe','capstone'])await cp(new URL('../docs/curriculum-expansion/ai-inference-batch-8/'+name+'.mjs',import.meta.url),new URL('inference-stage/'+name+'.mjs',dist));
await writeFile(new URL('inference-model.mjs',dist),'export * from "./inference-stage/chapters.mjs";\n');
await mkdir(new URL('jetson-stage/',dist),{recursive:true});
for(const name of ['chapters','memory','power','inference','capstone','numeric-answer'])await cp(new URL('../docs/curriculum-expansion/jetson-batch-9/'+name+'.mjs',import.meta.url),new URL('jetson-stage/'+name+'.mjs',dist));
await writeFile(new URL('jetson-model.mjs',dist),'export * from "./jetson-stage/chapters.mjs";\n');
const jetsonLessons=buildJetsonCatalog();
const jetsonModule={title:'Jetson',description:'Integrated memory, editable power-sample analysis, edge inference and embedded engineering. No native measurement required.',lessons:Object.keys(jetsonLessons)};
await mkdir(new URL('distributed-stage/',dist),{recursive:true});
for(const name of ['chapters','partition','topology','collectives','scaling','numeric-answer'])await cp(new URL('../docs/curriculum-expansion/distributed-batch-10/'+name+'.mjs',import.meta.url),new URL('distributed-stage/'+name+'.mjs',dist));
await writeFile(new URL('distributed-model.mjs',dist),'export * from "./distributed-stage/chapters.mjs";\n');
const distributedLessons=buildDistributedCatalog();
const distributedModule={title:'Distributed systems and scaling',description:'Editable rank-local arithmetic, logical ring and scaling experiments; directed topology calculation. No native execution or measurement required.',lessons:Object.keys(distributedLessons)};
const inferenceLessons=buildInferenceCatalog();
const inferenceModule={title:'AI inference engineering',description:'Quantisation, inference accounting, expert combine and capstone. Scalar functional experiments, editable logical accounting and configuration comparisons.',lessons:Object.keys(inferenceLessons)};
const aiLessons=buildAICatalog();
const aiModule={title:"AI kernel foundations",description:"Five browser-functional scalar practice lessons with separate calculated models; optional native GPU investigations are unverified.",lessons:Object.keys(aiLessons)};
const masteryLessons=await buildMasteryCatalog();
const masteryModule={title:"Mastery labs",description:"Seven practical lessons: after the core lessons, write and test your own kernels. Each case keeps its own full program.",lessons:Object.keys(masteryLessons)};
const architectureLessons=buildArchitectureCatalog();
const architectureModule={title:"Architecture foundations",description:"Three browser-first lessons: latency hiding, cache reuse and mixed precision. Calculated models and functional experiments are distinct from hardware performance.",lessons:Object.keys(architectureLessons)};
const performanceLessons=buildPerformanceCatalog();
const performanceModule={title:"Performance foundations",description:"Five lessons: registers, warp primitives, streams, fair measurement and roofline. Calculations and functional evidence precede optional hardware measurement.",lessons:Object.keys(performanceLessons)};
for(const catalog of [inferenceLessons,jetsonLessons,distributedLessons])addCalculationExperiments(catalog);
const fullCatalog=courseStructure([...modules,masteryModule,architectureModule,performanceModule,aiModule,advancedModule,inferenceModule,jetsonModule,distributedModule], {...lessons,...masteryLessons,...architectureLessons,...performanceLessons,...aiLessons,...advancedLessons,...inferenceLessons,...jetsonLessons,...distributedLessons});
console.log('Course parts:', fullCatalog.parts.map(part=>part.lessons.length).join('/'), 'lessons:',fullCatalog.order.length);
await writeFile(new URL("mastery-catalog.mjs",dist),'export const masteryLessons='+JSON.stringify(masteryLessons)+';\nexport const masteryModule='+JSON.stringify(masteryModule)+';\nexport const architectureLessons='+JSON.stringify(architectureLessons)+';\nexport const architectureModule='+JSON.stringify(architectureModule)+';\nexport const performanceLessons='+JSON.stringify(performanceLessons)+';\nexport const performanceModule='+JSON.stringify(performanceModule)+';\nexport const aiLessons='+JSON.stringify(aiLessons)+';\nexport const aiModule='+JSON.stringify(aiModule)+';\nexport const advancedLessons='+JSON.stringify(advancedLessons)+';\nexport const advancedModule='+JSON.stringify(advancedModule)+';\nexport const inferenceLessons='+JSON.stringify(inferenceLessons)+';\nexport const inferenceModule='+JSON.stringify(inferenceModule)+';\nexport const jetsonLessons='+JSON.stringify(jetsonLessons)+';\nexport const jetsonModule='+JSON.stringify(jetsonModule)+';\nexport const distributedLessons='+JSON.stringify(distributedLessons)+';\nexport const distributedModule='+JSON.stringify(distributedModule)+';\n');
await writeFile(new URL("starters.json", dist), JSON.stringify({...starters,...Object.fromEntries(Object.entries({...masteryLessons,...architectureLessons,...performanceLessons,...aiLessons,...advancedLessons,...inferenceLessons}).filter(([,lesson])=>!lesson.conceptual).map(([slug,lesson])=>[slug,lesson.cases[0].program]))}));

const gpuFiles = ["requirements.txt", "profile_workloads.py", "debug_workloads.py", "INVESTIGATIONS.md"];
const archive = Object.fromEntries(await Promise.all(gpuFiles.map(async (name) => [
  name, await readFile(new URL(`gpu/${name}`, src)),
])));
for (const [slug, source] of Object.entries(starters)) {
  archive[`kernels/${slug}.py`] = strToU8(source);
}

await writeFile(new URL("gpu/requirements.txt", dist), archive["requirements.txt"]);
await writeFile(new URL("gpu/cuda-python-investigations.zip", dist), zipSync(archive,archiveOptions));
console.log(`Built ${slugs.length} core lessons and ${Object.keys(masteryLessons).length} independent practice labs and ${Object.keys(architectureLessons).length} architecture chapters and ${Object.keys(performanceLessons).length} performance chapters and ${Object.keys(aiLessons).length} AI chapters and ${Object.keys(advancedLessons).length} advanced chapters and ${Object.keys(inferenceLessons).length} inference chapters in ${fileURLToPath(dist)}`);

let identity = {commit:null,date:null};
let version = '<span class="build-info">Development build</span>';
try {
  const dirty = execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim();
  if (!dirty) {
    const [commit, date] = execFileSync('git',['log','-1','--format=%H%n%cs'],{cwd:root,encoding:'utf8'}).trim().split('\n');
    identity = {commit,date};
    version = `<span class="build-info">Commit <a href="https://github.com/snowch/cuda-python-lab/commit/${commit}">${commit.slice(0,7)}</a> · ${date}</span>`;
  }
} catch { /* Source archives remain buildable without inventing a revision. */ }
const html = (await readFile(new URL('index.html',dist),'utf8')).replace('</body>',`<span hidden>${version}</span></body>`);
await writeFile(new URL('index.html',dist),html);
const release=await buildOffline(fileURLToPath(dist),identity);
if(process.env.PUBLISHED_COURSE_URL){
 release.retainedReleases=await retainPublishedReleases(fileURLToPath(dist),process.env.PUBLISHED_COURSE_URL,{currentId:release.id});
 await writeFile(new URL('release.json',dist),JSON.stringify(release));
 await writeFile(new URL(`releases/${release.id}/release.json`,dist),JSON.stringify(release));
}
