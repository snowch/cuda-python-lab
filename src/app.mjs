import {syncDebugMarkup,syncDebugPractical,syncDebugConsole,mountSyncDebug} from './sync-debug-trace.mjs';
import {timelineMarkup,mountTimeline} from "./execution-timeline.mjs";
import {observedLaunchMarkup} from './cuda-inspector.mjs';
import {softmaxMarkup,softmaxPractical,softmaxConsole,mountSoftmax} from './softmax-trace.mjs';
import {gatherMarkup,gatherPractical,gatherConsole,mountGather} from './gather-trace.mjs';
import {stencilMarkup,stencilPractical,stencilConsole,mountStencil} from './stencil-trace.mjs';
import {precisionMarkup,precisionPractical,precisionConsole,mountPrecision} from './precision-trace.mjs';
import {fusionMarkup,fusionPractical,fusionConsole,mountFusion} from './fusion-trace.mjs';
import {matmulMarkup,matmulPractical,matmulConsole,mountMatmul} from './matmul-trace.mjs';
import {tiledMarkup,tiledPractical,tiledConsole,mountTiled} from './tiled-transpose.mjs';
import {scanMarkup,scanPractical,scanConsole,mountScan} from './scan-trace.mjs';
import {histogramMarkup,histogramPractical,histogramConsole,mountHistogram} from './histogram.mjs';
import {reductionMarkup,reductionPractical,reductionConsole,mountReduction} from './reduction-trace.mjs';
import {divergenceMarkup,divergencePractical,divergenceConsole,mountDivergence} from './divergence.mjs';
import {coalescingMarkup,coalescingPractical,mountCoalescing} from './coalescing.mjs';
import {transferTrace,transferPractical,mountTransferTrace} from './transfer-trace.mjs';
import {strideMarkup,stridePractical,mountGridStride} from './grid-stride-map.mjs';
import {mapperMarkup,mapperPractical,debugConsole,mountThreadMapper} from './thread-mapper.mjs';
import {traceMarkup, firstValueExercises, firstValueInterpretation, firstValueRunNote, mountFirstValueTrace, mountFirstValueInterpretation} from './first-value-trace.mjs';
import {firstValuePrograms, firstValuePrediction} from './first-value-model.mjs';
import {mountGuide, guidedMarkup} from './guided-panel.mjs';
import {caseQuestion} from './guided-experiments.mjs';
import {materialSymbol} from "./material-symbols.mjs";
import {homeArchitecture} from "./home-architecture.mjs";
import {resourceSummary,lessonReferences,hardwareLocation,durationLabel} from "./lesson-resources.mjs";
import {mediaDurations} from "./media-durations.mjs";
import { compilerLabHTML, compilerNotebook } from "./compiler-lab.mjs";
import { migrateCudaImports } from "./source-migration.mjs";
import {mountSavedReview} from "./saved-version.mjs";
import {openLearnerWork, workKey} from "./learner-work.mjs";
import { registerReadingState, savedReadingState, legacyReadingWork, clearLegacyReadingWork, restoreReadingState } from "./experiment-state.mjs";
import { lessons as coreLessons, modules as coreModules } from "./course.mjs";
import { masteryLessons, masteryModule, architectureLessons, architectureModule, performanceLessons, performanceModule, aiLessons, aiModule, advancedLessons, advancedModule, inferenceLessons, inferenceModule, jetsonLessons, jetsonModule, distributedLessons, distributedModule } from "./mastery-catalog.mjs";
import {isJetson,jetsonContent,jetsonScenarios,mountJetsonModel} from "./mastery-jetson.mjs";
import {isDistributed,distributedContent,distributedScenarios,mountDistributedModel} from "./mastery-distributed.mjs";
const practiceLessons={...masteryLessons,...architectureLessons,...performanceLessons,...aiLessons,...advancedLessons,...inferenceLessons,...jetsonLessons,...distributedLessons};
import {benchmarkRoute,benchmarkScenarios,mountPerformanceModel,performanceContent} from "./mastery-performance.mjs";
import {isAICalculated,aiContent,aiScenarios,mountAIModel} from "./mastery-ai.mjs";
import { masteryMarkup, masteryPractical, masteryReference, masteryConsole, mountMastery, admitMastery, masteryNotebook } from "./mastery.mjs";
const lessons={...coreLessons,...practiceLessons};
const modules=[...coreModules,masteryModule,architectureModule,performanceModule,aiModule,advancedModule,inferenceModule,jetsonModule,distributedModule];
import { diagrams } from "./diagrams.mjs";
import { mountProgramEditor } from "./editor.mjs";
import { joinProgram, programExcerpt, splitProgram, standaloneProgram } from "./host-program.mjs";
import notebookRuntime from "./notebook-support.mjs";
import { makeNotebook } from "./notebook.mjs";
import { gridStrideTranscript, walkthroughs } from "./walkthroughs.mjs";
import { attachRunner } from "./browser-runner.mjs";

const order = modules.flatMap((module) => module.lessons);
const main = document.querySelector("main");
const courseNav = document.querySelector("#course-nav");
const courseNavigation = document.querySelector(".course-navigation");
const courseContents = document.querySelector("#course-contents");
courseNavigation.append(courseContents);
const syncCourseNav = () => { courseContents.hidden = !courseNav.open; };
syncCourseNav();
courseNav.addEventListener("toggle", syncCourseNav);
courseContents.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(['mastery-contents-jump','architecture-contents-jump','performance-contents-jump','ai-contents-jump','advanced-contents-jump','inference-contents-jump','jetson-contents-jump','distributed-contents-jump'].includes(link?.id)){
    event.preventDefault();
    const heading=document.querySelector('#contents-'+link.id.replace('-contents-jump','')+'-title');
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start'});
    return;
  }
  if(link?.hash!==location.hash)return;
  event.preventDefault();courseNav.open=false;syncCourseNav();
  main.focus({preventScroll:true});window.scrollTo(0,0);
});
courseNavigation.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !courseNav.open) return;
  courseNav.open = false;
  syncCourseNav();
  const trigger = courseNav.querySelector("summary");
  trigger.focus({ preventScroll: true });
  const bounds = trigger.getBoundingClientRect();
  const header = document.querySelector(".site-header").getBoundingClientRect().bottom;
  if (bounds.top < header || bounds.bottom > innerHeight)
    scrollTo({ top: scrollY + bounds.top - header - 12, behavior: "instant" });
  event.preventDefault();
});
let starters;
let activeEditor;
let activeRunner;
let activePage;
let lessonView;
const work = openLearnerWork(updateSaveStatus);
const state = work.state;
const workPanel = document.createElement('section');
workPanel.className = 'work-save';
workPanel.setAttribute('aria-label','Learner work');
workPanel.innerHTML = `<p id="work-status" tabindex="-1"></p>
  <div id="work-actions" hidden><button type="button" class="button" id="retry-save">Retry save</button>
  <button type="button" class="button" id="export-work">Export learner work</button></div>
  <details id="work-copies" hidden><summary>Review recovery copies</summary>
  <label>Saved version <select id="work-version"></select></label>
  <p id="work-copy-help"></p>
  <label>Copy contents <textarea id="work-copy-text" aria-describedby="work-copy-help" readonly rows="5"></textarea></label>
  <button type="button" class="button" id="remove-copy">Remove this recovery copy</button></details>
  <span class="work-announcement" role="status"></span>`;
const control = id => workPanel.querySelector('#'+id);
const versions = control('work-version');
const latestReview = mountSavedReview(workPanel, work, () => lessonView);
function versionLabel(copy) {
  const [field, slug, index] = copy.path;
  const kind = {legacy:'Saved collection', drafts:'Kernel', programs:'Program', predictions:'Earlier lesson prediction', caseAnswers:'Case prediction', preparations:'Previous program', restoredPrograms:'Undo restore', restoredDrafts:'Undo kernel restore', results:'Run result'};
  const lesson = lessons[slug];
  const parts = [kind[field] ?? field, lesson?.title ?? slug, lesson?.cases.find(c=>c.id===index)?.label ?? lesson?.cases[index]?.label, new Date(copy.savedAt).toLocaleString()];
  return parts.filter(Boolean).join(' · ');
}
function displayCopy() {
  const copy = work.copies.find(c => c.id === versions.value);
  if (!copy) return;
  const [field, slug, index] = copy.path;
  const lesson = lessons[slug];
  const where = [lesson?.title ?? slug, lesson?.cases.find(c=>c.id===index)?.label ?? lesson?.cases[index]?.label].filter(Boolean).join(' · ');
  const actions = {
    predictions:'This answer came from an earlier lesson-wide question.',
    caseAnswers:'Paste this answer into the prediction box for this case.',
    preparations:'The copy contains a case program and its shared-kernel state. Export learner work to keep both.',
    drafts:'Replace the kernel above “# Host code” in the editor.',
    restoredDrafts:'Replace the kernel above “# Host code” in the editor.',
    legacy:'Choose Export learner work to keep the complete earlier collection as JSON.',
    results:'Choose Export learner work to keep this run’s source, output and PTX.',
    programs:'Paste this complete program into the editor.',
    restoredPrograms:'Paste this complete program into the editor.',
  };
  control('work-copy-help').textContent = where + '. ' + (actions[field] ?? 'Export learner work to keep this copy.');
  control('work-copy-text').value = field === 'preparations' && typeof copy.value === 'object'
    ? copy.value.program : typeof copy.value === 'string' ? copy.value : JSON.stringify(copy.value,null,2);
}
function warnUnload(event) { event.preventDefault(); event.returnValue = ''; }
function updateSaveStatus() {
  lessonView?.guide?.update();
  lessonView?.trace?.update();
  const failed = Boolean(work.error);
  const conflict = work.copies.length > 0;
  const focused = document.activeElement;
  const stale = latestReview.update();
  const failure = work.error.startsWith('Recovery copies are full') ? work.error
    : 'Learner work could not be saved. ' + work.error + ' Keep this tab open. Export your work or retry.';
  const message = failed ? failure : work.saving ? 'Saving learner work…'
    : stale ? stale : conflict ? 'Learner work saved. Recovery copies are available for overlapping edits.'
    : work.saved ? 'Learner work saved in this browser.' : 'No edits to save yet.';
  control('work-status').textContent = message;
  const announcement = workPanel.querySelector('.work-announcement');
  const warning = failed ? failure : stale || (conflict ? 'Recovery copies are available.' : '');
  if (warning && announcement.textContent !== warning) announcement.textContent = warning;
  else if (!warning && announcement.textContent && announcement.textContent !== 'Learner work saved.' && !work.saving) announcement.textContent = 'Learner work saved.';
  control('work-actions').hidden = !failed && !conflict && !stale;
  control('retry-save').hidden = !failed;
  const alertLink=document.getElementById('work-recovery-link');
  if(alertLink) {
    alertLink.hidden = !failed && !stale && !conflict;
    alertLink.textContent = failed ? 'Unsaved changes · Review save options'
      : stale ? 'Saved version changed · Review your work' : 'Recovery copies available · Review your work';
  }
  control('work-copies').hidden = !conflict;
  if (workPanel.contains(focused) && focused.closest('[hidden]')) control('work-status').focus({preventScroll:true});
  workPanel.classList.toggle('needs-attention',failed || conflict || Boolean(stale));
  if (versions.dataset.ids !== work.copies.map(c=>c.id).join()) {
    const selected = versions.value;
    versions.replaceChildren(...work.copies.map(c=>new Option(versionLabel(c),c.id)));
    if (work.copies.some(c=>c.id===selected)) versions.value = selected;
    versions.dataset.ids = work.copies.map(c=>c.id).join();
    displayCopy();
  }
  const completion = document.getElementById('completion-note');
  if (completion) {
    document.getElementById('complete').checked = Boolean(state.completed[activePage]);
    const pending = work.isPending(['completed', activePage]);
    const note = pending && failed ? 'Save unavailable. Keep this tab open and retry or export learner work.'
      : pending ? 'Saving progress…'
      : Object.hasOwn(work.confirmed.completed, activePage) ? 'Progress saved in this browser.' : '';
    if (completion.textContent !== note) completion.textContent = note;
  }
  if (work.dirty) addEventListener('beforeunload',warnUnload);
  else removeEventListener('beforeunload',warnUnload);
}
versions.addEventListener('change',displayCopy);
control('retry-save').onclick = () => work.flush();
function exportLearnerWork() {
  const backup = work.backup();
  if (lessonView) {
    const {slug, index, caseId, program, answer} = lessonView.snapshot();
    backup.openLesson = {slug, caseIndex:index, caseId, program, prediction:answer};
  }
  download('cuda-python-learner-work.json',JSON.stringify(backup,null,2),'application/json');
}
control('export-work').onclick = exportLearnerWork;
control('remove-copy').onclick = () => {
  if (confirm('Remove the selected recovery copy from this browser? Export learner work first to keep a file.')) work.removeCopy(versions.value);
};
await work.load();
work.migrate(legacyReadingWork(), clearLegacyReadingWork);

const escape = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const number = (slug) => String(order.indexOf(slug) + 1).padStart(2, "0");
const lessonURL = (slug) => `#lesson/${slug}`;
const lessonLink = (slug) => `<a data-progress-lesson="${slug}" href="${lessonURL(slug)}">${escape(lessons[slug].title)}<span class="lesson-done" role="img" aria-label="${practiceLessons[slug]?'Reading complete':'Complete'}" ${state.completed[slug]?'':'hidden'}>${materialSymbol('check')}</span></a>`;
const themeControl = document.querySelector("#theme");
const prefersDark = matchMedia("(prefers-color-scheme: dark)");
let themeChoice;
try {
  themeChoice = localStorage.getItem("cuda-python-lab-theme");
} catch {
  // Theme selection is still available for this page.
}
function applyTheme() {
  const theme = themeChoice ?? (prefersDark.matches ? "dark" : "light");
  document.documentElement.dataset.theme = theme;
  themeControl.textContent = theme === "dark" ? "Light theme" : "Dark theme";
}
if (themeChoice !== "light" && themeChoice !== "dark") themeChoice = null;
document.querySelector("#course-nav > summary").insertAdjacentHTML("beforeend",materialSymbol("expand_more","course-chevron"));
applyTheme();
prefersDark.addEventListener("change", applyTheme);
themeControl.addEventListener("click", () => {
  themeChoice = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme();
  try {
    localStorage.setItem("cuda-python-lab-theme", themeChoice);
  } catch {
    // Keep the theme active until the page closes.
  }
});

const sectionID=module=>"section-"+modules.indexOf(module);
const masterySectionURL=()=> "#course/"+sectionID(masteryModule);
const architectureSectionURL=()=> "#course/"+sectionID(architectureModule);
const performanceSectionURL=()=> "#course/"+sectionID(performanceModule);
const advancedSectionURL=()=> "#course/"+sectionID(advancedModule);
const jetsonSectionURL=()=> "#course/"+sectionID(jetsonModule);
const distributedSectionURL=()=> "#course/"+sectionID(distributedModule);
const inferenceSectionURL=()=> "#course/"+sectionID(inferenceModule);
const aiSectionURL=()=> "#course/"+sectionID(aiModule);
function updateNav(page) {
  const module = modules.find((part) => part.lessons.includes(page));
  const current = lessons[page]?.title ?? { course: "Course outline", gpu: "Appendix A", compiler: "Compiler lab" }[page];
  document.querySelector("#course-location").innerHTML = `<ol>
    ${module ? `<li><span aria-hidden="true">/</span><a href="#course/${sectionID(module)}">${escape(module.title)}</a></li>` : ""}
    <li><span aria-hidden="true">/</span><span aria-current="page">${escape(current)}</span></li>
  </ol>`;
  const completed = order.filter((slug) => state.completed[slug]).length;
  document.querySelector("#progress").max = order.length;
  document.querySelector("#progress").value = completed;
  document.querySelectorAll("[data-page]").forEach((link) => {
    if (link.dataset.page === page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.querySelector("#mastery-contents-jump").href=masterySectionURL();
  document.querySelector("#mastery-contents-jump").textContent=`Mastery labs — ${masteryModule.lessons.length} active`;
  document.querySelector("#architecture-contents-jump").href=architectureSectionURL();
  document.querySelector("#architecture-contents-jump").textContent=`Architecture foundations — ${architectureModule.lessons.length} active`;
  document.querySelector("#performance-contents-jump").href=performanceSectionURL();
  document.querySelector("#performance-contents-jump").textContent=`Performance foundations — ${performanceModule.lessons.length} active`;
  document.querySelector("#ai-contents-jump").href=aiSectionURL();
  document.querySelector("#ai-contents-jump").textContent=`AI kernel foundations — ${aiModule.lessons.length} active`;
  document.querySelector('#advanced-contents-jump').href=advancedSectionURL();
  document.querySelector('#advanced-contents-jump').textContent=`Advanced performance engineering — ${advancedModule.lessons.length} active`;
  document.querySelector('#inference-contents-jump').href=inferenceSectionURL();
  document.querySelector('#inference-contents-jump').textContent=`AI inference engineering — ${inferenceModule.lessons.length} active`;
  document.querySelector('#jetson-contents-jump').href=jetsonSectionURL();
  document.querySelector('#jetson-contents-jump').textContent=`Jetson embedded GPU computing — ${jetsonModule.lessons.length} active`;
  document.querySelector('#distributed-contents-jump').href=distributedSectionURL();
  document.querySelector('#distributed-contents-jump').textContent=`Distributed GPU computing — ${distributedModule.lessons.length} active`;
  const focusedDistributed=document.activeElement?.id==='contents-distributed-title';
  const focusedJetson=document.activeElement?.id==='contents-jetson-title';
  const focusedInference=document.activeElement?.id==='contents-inference-title';
  const focusedAdvanced=document.activeElement?.id==='contents-advanced-title';
  const focusedAI=document.activeElement?.id==="contents-ai-title";
  const focusedPerformance=document.activeElement?.id==="contents-performance-title";
  const focusedMastery=document.activeElement?.id==="contents-mastery-title";
  const focusedArchitecture=document.activeElement?.id==="contents-architecture-title";
  const focusedHref=document.activeElement?.closest("#lesson-nav a")?.getAttribute("href");
  document.querySelector("#lesson-nav").innerHTML = modules.map((module) => `
    <section class="nav-group" ${module===masteryModule?'id="contents-mastery" aria-labelledby="contents-mastery-title"':module===architectureModule?'id="contents-architecture" aria-labelledby="contents-architecture-title"':module===performanceModule?'id="contents-performance" aria-labelledby="contents-performance-title"':module===aiModule?'id="contents-ai" aria-labelledby="contents-ai-title"':module===advancedModule?'id="contents-advanced" aria-labelledby="contents-advanced-title"':module===inferenceModule?'id="contents-inference" aria-labelledby="contents-inference-title"':module===jetsonModule?'id="contents-jetson" aria-labelledby="contents-jetson-title"':module===distributedModule?'id="contents-distributed" aria-labelledby="contents-distributed-title"':''}>
      <h2 ${module===masteryModule?'id="contents-mastery-title" tabindex="-1"':module===architectureModule?'id="contents-architecture-title" tabindex="-1"':module===performanceModule?'id="contents-performance-title" tabindex="-1"':module===aiModule?'id="contents-ai-title" tabindex="-1"':module===advancedModule?'id="contents-advanced-title" tabindex="-1"':module===inferenceModule?'id="contents-inference-title" tabindex="-1"':module===jetsonModule?'id="contents-jetson-title" tabindex="-1"':module===distributedModule?'id="contents-distributed-title" tabindex="-1"':''}>${escape(module.title)}</h2>
      <ul>${module.lessons.map((slug) => `
        <li><a class="lesson-link" href="${lessonURL(slug)}" ${page === slug ? 'aria-current="page"' : ""}>
          <span class="lesson-index">${number(slug)}</span>
          <span>${escape(lessons[slug].title)}</span>
          ${state.completed[slug] ? '<span class="lesson-done" role="img" aria-label="'+(practiceLessons[slug]?'Reading complete':'Complete')+'">'+materialSymbol('check')+'</span>' : ""}
        </a></li>`).join("")}
      </ul>
    </section>`).join("");
  if(focusedMastery)document.querySelector('#contents-mastery-title')?.focus({preventScroll:true});
  if(focusedDistributed)document.querySelector('#contents-distributed-title')?.focus({preventScroll:true});
  if(focusedJetson)document.querySelector('#contents-jetson-title')?.focus({preventScroll:true});
  if(focusedInference)document.querySelector('#contents-inference-title')?.focus({preventScroll:true});
  if(focusedAdvanced)document.querySelector('#contents-advanced-title')?.focus({preventScroll:true});
  if(focusedAI)document.querySelector('#contents-ai-title')?.focus({preventScroll:true});
  if(focusedPerformance)document.querySelector('#contents-performance-title')?.focus({preventScroll:true});
  if(focusedArchitecture)document.querySelector('#contents-architecture-title')?.focus({preventScroll:true});
  if(focusedHref)document.querySelector('#lesson-nav a[href="'+focusedHref+'"]')?.focus({preventScroll:true});
  for(const link of main.querySelectorAll('[data-progress-lesson]'))link.querySelector('.lesson-done').hidden=!state.completed[link.dataset.progressLesson];
}

function showCourse() {
  main.innerHTML = `<div class="resource-page">
    <div class="course-home-opening"><div class="course-home-copy">
    <h1>CUDA Python Lab</h1>
    <p class="lead">Learn GPU programming with CUDA Python. Run supported complete programs with GPGPU-Sim in the browser; explore clearly labelled calculations where browser execution is unavailable.</p>
    <p><a id="mastery-outline-jump" class="button" href="${masterySectionURL()}">Jump to mastery labs (${masteryModule.lessons.length} active)</a> <a id="architecture-outline-jump" class="button" href="${architectureSectionURL()}">Jump to architecture foundations (${architectureModule.lessons.length} active)</a> <a id="performance-outline-jump" class="button" href="${performanceSectionURL()}">Jump to performance foundations (${performanceModule.lessons.length} active)</a> <a id="ai-outline-jump" class="button" href="${aiSectionURL()}">Jump to AI kernel foundations (${aiModule.lessons.length} active)</a> <a id="advanced-outline-jump" class="button" href="${advancedSectionURL()}">Jump to advanced performance (${advancedModule.lessons.length} active)</a> <a id="inference-outline-jump" class="button" href="${inferenceSectionURL()}">Jump to AI inference (${inferenceModule.lessons.length} active)</a> <a id="jetson-outline-jump" class="button" href="${jetsonSectionURL()}">Jump to Jetson (${jetsonModule.lessons.length} active)</a> <a id="distributed-outline-jump" class="button" href="${distributedSectionURL()}">Jump to distributed GPUs (${distributedModule.lessons.length} active)</a></p>
    <section class="reading course-start">
      <h2>Before you start</h2>
      <p>You’ll need to know how to read Python functions, loops, and array indices. The browser simulator needs no GPU or installation. For optional hardware experiments, use an NVIDIA GPU with Jupyter or a hosted GPU runtime such as Google Colab. Diagrams and recordings show how CUDA maps your code to hardware.</p>
      <p>Start with twelve core labs, then continue with five follow-up labs on memory access, precision, synchronization, and tuning. Then put your skills together in seven independent mastery labs, three architecture foundations chapters, five performance foundations chapters and five AI kernel foundations chapters. Attention and KV use calculated models only.</p>
      <p><a href="#gpu">Appendix A</a> covers notebook setup, debugging, and profiling.</p>
      <a class="button primary" href="${lessonURL(order[0])}">Start the first lab</a>
    </section></div>${homeArchitecture('python')}</div>
    <div class="course-modules">
      ${modules.map((module) => `<section class="course-module" id="${sectionID(module)}">
        <h2>${escape(module.title)}</h2>
        <p>${escape(module.description)}</p>
        <ol start="${Number(number(module.lessons[0]))}">
          ${module.lessons.map((slug) => `<li>${lessonLink(slug)}<p>${escape(lessons[slug].summary)}</p></li>`).join("")}
        </ol>
      </section>`).join("")}
    </div>
    <p class="credit">These seven mastery labs, three architecture foundations chapters, five performance foundations chapters and five AI kernel foundations chapters are available in this course release. Future roadmap parts are planned, not active. If using an older saved course, open App status and offline access to check for an update; apply the downloaded update or reload online without deleting your saved work.</p>
    <p class="credit"><a href="#compiler">Optional GPU lab · What happens at the first launch?</a></p>
    <p class="credit">Inspired by the predict, run, and explain activities in <a href="https://snowch.github.io/cuda-cpp-lab/v2/">CUDA C++ Lab</a>.</p>
  </div>`;
}

function showGpu() {
  main.innerHTML = `<div class="resource-page">
    <h1 class="appendix-title">Appendix A. Run on an NVIDIA GPU</h1>
    <p class="lead">Use an NVIDIA GPU on your computer or through a hosted notebook service. Start with the lab notebook, then use the investigations to measure and debug GPU work.</p>
    <section class="reading">
      <h2>Run with GPGPU-Sim in the browser</h2>
      <p><strong>Run</strong> executes your full Python program in the browser. The browser’s compatibility compiler translates the kernel to GPU instructions (PTX), then GPGPU-Sim runs them. The downloaded notebook uses Numba-CUDA-MLIR on an NVIDIA GPU. Use <strong>Inspect compiled PTX</strong> to see the instructions.</p>
      <p>Use <code>print()</code> in <code>main()</code> to show values in the Console. Use the GPU notebook for print calls inside kernels and for hardware timing.</p>
      <p><a href="${new URL("./runtime/gpgpu-sim-LICENSE.txt",import.meta.url).href}">GPGPU-Sim and LLVM licences</a> · <a href="${new URL("./runtime/pyodide-LICENSE.txt",import.meta.url).href}">Pyodide licence</a></p>
    </section>
    <section class="reading">
      <h2>Open and run a lab notebook</h2>
      <p>The notebooks use Numba-CUDA-MLIR, NVIDIA’s successor to Numba-CUDA. This course teaches its CUDA API; you do not need a separate Numba course. <a href="#compiler">Explore first-launch compilation in an optional GPU lab.</a></p>
      <ol>
        <li>In a lesson, choose <strong>Download notebook</strong>. It includes your open program, every starter case in this lesson and a separate cell for each runnable task.</li>
        <li>Open the file in Jupyter on a machine with an NVIDIA GPU, or upload it to <a href="https://colab.research.google.com/">Google Colab</a>. In Colab, choose <strong>Runtime → Change runtime type</strong>, select a GPU, and save.</li>
        <li>Run <strong>Set up this notebook</strong> to see your Python environment, backend and GPU. Follow its installation guidance if needed, then restart the kernel and rerun setup.</li>
        <li>Run <strong>Your exported program</strong> or a numbered experiment with Shift+Enter. Read the starter comparison and task feedback under the same cell. Switch cases by running another cell in the notebook.</li>
      </ol>
    </section>
    <section class="reading">
      <h2>Set up Python locally</h2>
      <p>Use Python 3.12, an NVIDIA GPU with compute capability 7.0 or later, and a driver compatible with CUDA 12. Download <a href="${new URL("./gpu/requirements.txt",import.meta.url).href}" download>requirements.txt</a>, open a terminal in its directory, and run these commands in a compatible Linux environment. On Jetson, check your JetPack release, Python version and ARM64 wheel plan first. Select the environment in Jupyter after installation.</p>
      <pre tabindex="0" role="region" aria-label="Local Python setup commands"><code>python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt</code></pre>
      <p><a href="https://nvidia.github.io/numba-cuda-mlir/">Numba-CUDA-MLIR documentation</a></p>
    </section>
    <section class="reading">
      <h2>Profile larger workloads on hardware</h2>
      <p><a href="${new URL("./gpu/cuda-python-investigations.zip",import.meta.url).href}" download>Download the native investigations</a>, extract the archive, and open a terminal in the extracted directory. The included INVESTIGATIONS.md explains what to compare for each workload. For the softmax investigation, install a CUDA-enabled build of PyTorch for your GPU.</p>
      <pre tabindex="0" role="region" aria-label="Hardware profiling commands"><code>python profile_workloads.py affine --sizes 4096 1048576
python profile_workloads.py transpose --rows 2049 --cols 4093
python profile_workloads.py softmax --rows 4096 --cols 129</code></pre>
      <p>Check the output before interpreting timings. Record the GPU and input shape. Use Nsight Systems to see when copies and kernels run, or Nsight Compute to inspect kernel counters such as memory sectors.</p>
      <p><a href="https://pytorch.org/get-started/locally/">PyTorch installation selector</a> · <a href="https://developer.nvidia.com/nsight-systems">Nsight Systems</a> · <a href="https://developer.nvidia.com/nsight-compute">Nsight Compute</a></p>
    </section>
    <section class="reading">
      <h2>Find incorrect memory accesses and synchronization</h2>
      <p>In the extracted archive, open <strong>INVESTIGATIONS.md</strong> and follow the Compute Sanitizer exercise. Compare the reports from the faulty and corrected kernels. Memcheck checks invalid memory accesses, racecheck checks shared-memory hazards, and synccheck checks synchronization primitives.</p>
    </section>
    <section class="reading">
      <h2>Estimate how many blocks can run together</h2>
      <p>A streaming multiprocessor (SM) is the part of a GPU that runs thread blocks. A block is resident while it holds resources on an SM. Those resources include thread slots, registers (storage for each thread’s values), and shared memory. Occupancy is the fraction of the SM’s maximum number of warps that are resident.</p>
      <p>Use this example SM with 16 block slots, 2,048 thread slots, 65,536 registers, and 64 KiB (65,536 bytes) of shared memory. The model divides each budget by what one block needs. The smallest result limits the number of blocks. It assumes enough blocks to fill the SM and ignores hardware allocation increments.</p>
      <div class="lesson-card" id="launch-resources">
        <div class="actions">
          <div class="resource-control">
            <label for="resource-threads">Threads per block</label>
            <select id="resource-threads"><option>64</option><option>128</option><option>256</option><option>512</option></select>
          </div>
          <div class="resource-control">
            <label for="resource-registers">Registers per thread</label>
            <select id="resource-registers"><option>32</option><option selected>40</option><option>64</option></select>
          </div>
          <div class="resource-control">
            <label for="resource-shared">Shared memory per block (KiB)</label>
            <select id="resource-shared"><option>0</option><option selected>8</option><option>16</option><option>32</option></select>
          </div>
        </div>
        <p role="status" id="resource-result"></p>
        <div id="resource-limits"></div>
      </div>
      <p>With 40 registers per thread and 8 KiB per block, compare 64 and 256 threads per block. Which resource limits each launch? For 256 threads, change shared memory to 16 KiB. Check which limit changes. Use Nsight Compute to check occupancy and its limits on the actual GPU.</p>
    </section>
    <section class="reading">
      <h2>Profiling capstone. Compare two launches with a fused kernel</h2>
      <p>In <strong>INVESTIGATIONS.md</strong>, follow the capstone to predict, check, measure, and explain the effect of keeping an intermediate value within a thread. Use identical inputs and block sizes for each pair of timings.</p>
      <pre tabindex="0" role="region" aria-label="Fusion profiling command"><code>python profile_workloads.py fusion --sizes 4096 1048583 4194304 --threads 64 128 256</code></pre>
      <p>Use the fusion lab to predict changes in array accesses. The GPU investigation supplies launch timings, register counts, and profiler evidence. Record the conditions for a conclusion that another developer can check.</p>
    </section>
  </div>`;
  const worksheet = main.querySelector("#launch-resources");
  function updateResources() {
    const threads = Number(worksheet.querySelector("#resource-threads").value);
    const registers = Number(worksheet.querySelector("#resource-registers").value);
    const shared = Number(worksheet.querySelector("#resource-shared").value);
    const limits = [
      ["Block slots", 16],
      ["Thread slots", Math.floor(2048 / threads)],
      ["Registers", Math.floor(65536 / (threads * registers))],
      ["Shared memory", shared ? Math.floor(64 / shared) : Infinity],
    ];
    const blocks = Math.min(...limits.map(([, limit]) => limit));
    const warps = blocks * threads / 32;
    worksheet.querySelector("#resource-result").textContent =
      `${blocks} resident blocks · ${warps} of 64 warps · ${Math.round(warps / 64 * 100)}% estimated occupancy`;
    worksheet.querySelector("#resource-limits").innerHTML = formatTable(["Resource", "Block limit"],
      limits.map(([resource, limit]) => [resource, limit === Infinity ? "No limit" : limit]));
  }
  worksheet.addEventListener("change", updateResources);
  updateResources();
}

function formatTable(headers, rows) {
  return `<div class="table-scroll" tabindex="0"><table>
    <thead><tr>${headers.map((header) => `<th scope="col">${escape(header)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((values) => `<tr>${values.map((value) => `<td>${escape(value)}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>`;
}

function formatLessonIntro(intro, program) {
  return intro.map((part, index) => {
    if (typeof part === "string") return `<p>${escape(part)}</p>`;
    const caption = `excerpt-caption-${index}`;
    return `<figure class="lesson-excerpt">
      <figcaption id="${caption}">${escape(part.label)} · Starter excerpt</figcaption>
      <pre tabindex="0" aria-labelledby="${caption}"><code>${escape(programExcerpt(program, part))}</code></pre>
    </figure>`;
  }).join("");
}

function showCalculatedLesson(slug) {
  const lesson=lessons[slug],ai=isAICalculated(slug),jetson=isJetson(slug),distributed=isDistributed(slug),modelOnly=ai||jetson||distributed,spec=distributed?distributedContent[slug]:jetson?jetsonContent[slug]:ai?aiContent[slug]:performanceContent[slug],scenarios=distributed?distributedScenarios(slug):jetson?jetsonScenarios(slug):ai?aiScenarios(slug):benchmarkScenarios,index=order.indexOf(slug);
  main.innerHTML=`<article>
    <header class="lesson-heading"><h1>${escape(lesson.title)}</h1><p class="lead">${escape(lesson.summary)}</p>
      <button type="button" class="trace-link mastery-task-jump" id="mastery-task-jump" aria-controls="guided-title">Jump to current analysis task</button>
      ${lesson.intro.map(p=>'<p>'+escape(p)+'</p>').join('')}</header>
    <section class="value-trace" aria-labelledby="guided-title">
      <h2 id="guided-title" tabindex="-1">${escape(spec.heading)}</h2>
      <p>Prerequisites: ${spec.prereqs.map(([route,label])=>'<a href="#lesson/'+route+'">'+escape(label)+'</a>').join(' · ')}.</p>
      ${modelOnly?'<div id="architecture-model"></div>':spec.model}
    </section>
    <section class="reading"><h2>Interpret your evidence</h2>
      <p>${modelOnly?escape(spec.explain):"Which boundary did you compare? Explain how the ranges and outliers affect your confidence. Reject a comparison if work or boundaries do not match."}</p>
      ${modelOnly?"":`<details id="benchmark-reference"><summary>Check held-out interpretation (optional)</summary><p>${escape(spec.explain)}</p></details>`}
    </section>
    ${modelOnly?"":`<section class="reading" aria-labelledby="benchmark-native-title"><h2 id="benchmark-native-title">Optional native measurement</h2>
      <p>${escape(spec.native)}</p>
      <p><a class="button" href="${new URL('./gpu/native-measure.py',import.meta.url).href}" download="native-measure.py">Download native-measure.py</a></p>
      <p>On a compatible real NVIDIA GPU, use NumPy and a Numba CUDA installation that supports <code>from numba import cuda</code>; this script is not the browser’s MLIR runner. Consult <a href="#gpu">GPU setup and tools</a> for hardware context, then run the script in that compatible environment. Keep the raw JSON, complete correctness checks and environment record. Do not compare host times with CUDA-event times.</p>
      <pre tabindex="0"><code>python native-measure.py</code></pre>
    </section>`}
    ${jetson||distributed?"":`<section class="lesson-resources" aria-label="Optional lesson resources">${lessonReferences(slug)}</section>`}
    <section class="lesson-completion" aria-label="Lesson completion"><label class="completion-label"><input type="checkbox" id="complete" aria-describedby="completion-note" ${state.completed[slug]?'checked':''}> Mark reading complete</label><p id="completion-note" role="status"></p></section>
    <nav class="lesson-footer" aria-label="Lesson sequence">
      <a class="lesson-card" href="${lessonURL(order[index-1])}"><span class="lesson-direction">← Previous lesson</span><strong>${escape(lessons[order[index-1]].title)}</strong></a>
      ${order[index+1]?`<a class="lesson-card lesson-next" href="${lessonURL(order[index+1])}"><span class="lesson-direction">Next lesson →</span><strong>${escape(lessons[order[index+1]].title)}</strong></a>`:'<a class="lesson-card lesson-next" href="#course">Course outline</a>'}
    </nav></article>`;
  const find=id=>main.querySelector('#'+id),root=find('architecture-model');
  if(distributed)mountDistributedModel(slug,root);else if(jetson)mountJetsonModel(slug,root);else if(ai)mountAIModel(slug,root);else mountPerformanceModel(slug,root);
  const notes=document.createElement('section');notes.className='prediction benchmark-prediction';
  notes.innerHTML='<label for="prediction" id="prediction-label">Your prediction</label><textarea id="prediction" rows="2" placeholder="Record your prediction or interpretation."></textarea><p class="editor-note">Saved for this case; model rows are calculations.</p><span id="benchmark-review" hidden></span>';
  if(jetson||distributed)root.append(notes);else root.insertBefore(notes,root.querySelector('[aria-label="Model steps"]'));
  const exportButton=document.createElement('button');exportButton.type='button';exportButton.id='benchmark-export-work';exportButton.className='button';exportButton.textContent='Export learner work';root.append(exportButton);
  const prediction=find('prediction'),buttons=[...root.querySelectorAll('[aria-label="Model case"] button')];
  let current=0,initializing=true;
  const answer=(record=state)=>record.caseAnswers?.[slug]?.[lesson.cases[current].id]??'';
  function choose(i,save=true){
    current=i;prediction.value=answer();find('prediction-label').textContent=((inferenceLessons[slug]||jetson||distributed)?'Your saved explanation · ':'Your prediction · ')+scenarios[i].label;
    if(save)work.change(['cases',slug],i);
    latestReview.reset();updateSaveStatus();
  }
  buttons.forEach((button,i)=>button.addEventListener('click',()=>choose(i,!initializing)));
  const selected=Number(state.cases[slug]);if(Number.isInteger(selected)&&buttons[selected])buttons[selected].click();else choose(0,false);initializing=false;
  prediction.oninput=()=>work.change(['caseAnswers',slug,lesson.cases[current].id],prediction.value);
  lessonView={editorNotice:find('benchmark-review'),
    snapshot:()=>({slug,index:current,caseId:lesson.cases[current].id,context:lesson.title+' · '+lesson.cases[current].label,program:'',savedProgram:'',answer:prediction.value,savedAnswer:answer(work.confirmed)}),
    apply(version){work.refresh(['caseAnswers']);if(work.dirty||work.saving||work.error)return;prediction.value=version.savedAnswer;prediction.focus();latestReview.reset();updateSaveStatus();}
  };
  find('benchmark-export-work').onclick=exportLearnerWork;
  find('mastery-task-jump').onclick=()=>{const h=find('guided-title');h.focus({preventScroll:true});h.scrollIntoView({block:'start'});};
  find('complete').onchange=()=>{work.change(['completed',slug],find('complete').checked);updateNav(slug);};
}

function showLesson(slug) {
  const lesson = lessons[slug];
  const index = order.indexOf(slug);
  const walkthrough = walkthroughs[slug];
  const firstValue = slug === 'first-value';
  const vectorAdd = slug === 'vector-add';
  const gridStride = slug === 'grid-stride';
  const transfers = slug === 'transfers';
  const coalescing = slug === 'coalescing';
  const divergence = slug === 'divergence';
  const reduction = slug === 'reduction';
  const histogram = slug === 'histogram';
  const scan = slug === 'scan';
  const tiled = slug === 'tiled-transpose';
  const matmul = slug === 'matmul';
  const softmax = slug === 'softmax';
  const gather = slug === 'gather';
  const stencil = slug === 'stencil';
  const precision = slug === 'precision';
  const syncDebug = slug === 'sync-debug';
  const fusion = slug === 'fusion';
  const mastery = Boolean(practiceLessons[slug]);
  const cooperative = slug==='mastery-hierarchical-reduction'||slug==='mastery-stable-compaction'||Boolean(architectureLessons[slug]||performanceLessons[slug]||aiLessons[slug]||advancedLessons[slug]||inferenceLessons[slug]);
  const compactExperiment = mastery || reduction || histogram || scan || tiled || matmul || softmax || gather || stencil || precision || syncDebug || fusion;
  const localPrediction = divergence || compactExperiment;
  const mapped = vectorAdd || gridStride;
  const modeled = firstValue || mapped || transfers || coalescing || localPrediction || softmax || gather || stencil || precision || syncDebug;
  const retiredTranscript = gridStride ? gridStrideTranscript : undefined;
  const defaultCaseIndex = 0;
  const defaultProgram = standaloneProgram(starters[slug], lesson.cases[defaultCaseIndex]);
  const predictionMarkup = `<section class="prediction">
      <label for="prediction" id="prediction-label">Predict before you run</label>
      <p id="prediction-prompt"></p>
      ${mapped ? '<p id="prediction-evidence"></p>' : ''}
      <textarea id="prediction" rows="3" aria-describedby="prediction-prompt${mapped ? ' prediction-evidence notes-scope' : (firstValue || localPrediction || gather || stencil || precision || syncDebug) ? ' notes-scope' : ''}"></textarea>
      ${modeled ? `<p id="notes-scope">${firstValue ? 'Your prediction is saved here, including after edits.' : vectorAdd ? 'Notes stay with this experiment and may include earlier runs.' : 'Notes stay with this case and may include earlier runs.'}</p>` : ''}
      <details id="earlier-prediction" hidden><summary>Earlier lesson prediction</summary>
        <p>This answer was saved for the whole lesson. Copy any part you want to use for this case.</p>
        <label>Earlier answer<textarea id="legacy-answer" readonly rows="2"></textarea></label>
      </details>
    </section>`;
  main.innerHTML = `<article${firstValue ? ' class="first-value-lesson"' : ''}>
    <header class="lesson-heading">
      <h1>${escape(lesson.title)}</h1>
      <p class="lead">${escape(lesson.summary)}</p>
      ${cooperative?'<button type="button" class="trace-link mastery-task-jump" id="mastery-task-jump" aria-controls="guided-title">Jump to current practice task</button>':''}
      <div class="reading lesson-context">
        ${firstValue ? `<p>The CPU runs Python. We call it the <strong>host</strong>. The GPU is the <strong>device</strong>. A function the host launches on the GPU is called a <strong>kernel</strong>. Each thread runs one instance of that function. Here you can follow a single thread from launch to result.</p>
          <p>NumPy creates the arrays. Numba defines and compiles the kernel. The course runs the compiled instructions in GPGPU-Sim, a GPU simulator in your browser.</p>` : `
          ${coalescing || vectorAdd || gridStride ? "" : formatLessonIntro(mastery ? lesson.intro : lesson.intro.slice(0,1), defaultProgram)}

          ${mastery || mapped || transfers || coalescing || localPrediction || softmax || gather || stencil || precision || syncDebug ? '' : `<details id="starter-notes"><summary>Read the starter program</summary>
            ${formatLessonIntro(lesson.intro.slice(1), defaultProgram)}</details>`}`}
      </div>
    </header>

    ${firstValue?traceMarkup:vectorAdd?mapperMarkup:gridStride?strideMarkup:transfers?transferTrace:coalescing?coalescingMarkup:divergence?divergenceMarkup:reduction?reductionMarkup:histogram?histogramMarkup:scan?scanMarkup:tiled?tiledMarkup:matmul?matmulMarkup:softmax?softmaxMarkup:gather?gatherMarkup:stencil?stencilMarkup:precision?precisionMarkup:syncDebug?syncDebugMarkup:fusion?fusionMarkup:mastery?masteryMarkup(slug):''}
    <div class="lab-layout">
    <section class="reading experiment guided" aria-labelledby="guided-title">
      <h2 id="guided-title" ${cooperative?'tabindex="-1"':''}>${firstValue ? "Try it yourself" : "Run the experiment"}</h2>
      ${firstValue ? firstValueExercises : ""}
      <div class="experiment-choices">
        ${vectorAdd ? '<input type="hidden" id="case" value="0">' : `<label class="case-control" for="case" ${lesson.cases.length === 1 ? "hidden" : ""}>Starter case
            <select id="case" ${lesson.cases.length > 1 ? 'aria-describedby="case-note"' : ""}>${lesson.cases.map(({label,scalars,blocks,threads}, i) => ({i,label:gridStride ? `${scalars.n} elements · starts with ${blocks[0]*threads[0]} threads` : label})).map(({i,label})=>`<option value="${i}">${escape(label)}</option>`).join("")}</select>
        </label>`}
        ${firstValue || mapped || transfers || coalescing || localPrediction ? "" : '<label for="guided-task">Guided task<select id="guided-task"></select></label>'}
      </div>
      ${vectorAdd ? mapperPractical : gridStride ? stridePractical : transfers ? transferPractical : coalescing ? coalescingPractical : divergence ? divergencePractical : reduction ? reductionPractical : histogram ? histogramPractical : scan ? scanPractical : tiled ? tiledPractical : matmul ? matmulPractical : softmax ? softmaxPractical : gather ? gatherPractical : stencil ? stencilPractical : precision ? precisionPractical : syncDebug ? syncDebugPractical : fusion ? fusionPractical : mastery && !cooperative ? masteryPractical(slug) : ""}
      ${guidedMarkup(vectorAdd ? '<input type="hidden" id="guided-task" value="explore">' : firstValue ? '<label for="guided-task">Starting point<select id="guided-task"></select></label>' :
        localPrediction ? '<label for="guided-task">Other guided tasks<select id="guided-task"></select></label>' :
        mapped || transfers || coalescing ? '<p id="case-note">Cases share kernel edits and keep separate host code and predictions.</p><label for="guided-task">Other guided tasks<select id="guided-task"></select></label>' : "", compactExperiment)}
      ${cooperative?masteryPractical(slug):''}
      ${compactExperiment ? '<button class="trace-link" id="continue-to-prediction" type="button" aria-controls="prediction">Continue to prediction and Python source</button>' : ""}
    </section>
    ${localPrediction && !compactExperiment ? '' : predictionMarkup}

    <section class="workbench" aria-labelledby="workbench-title">
      <div class="workbench-card">
        <div class="editor-top">
          <div><h2 id="workbench-title">Python source</h2><span class="editor-title">${slug}.py</span></div>
          <details id="editor-tools"><summary>Editor tools</summary>
            <div class="actions">
              <button class="button" id="show-target" type="button">Show target line</button>
              <button class="button" id="show-main" type="button">Show main()</button>
              <button class="button" id="restore" type="button">Restore starter</button>
              <button class="button" id="undo-restore" type="button" hidden>Undo restore</button>
              <button class="button" id="update-imports" type="button" hidden>Update CUDA imports</button>
              <button class="button" id="download-source" type="button">Export .py</button>
              <button class="button" id="backup-work" type="button">Export all learner work</button>
            </div>
            <a href="#gpu">GPU setup instructions</a>
            <p class="editor-note" id="target-note" role="status" hidden></p>
          </details>
        </div>
        <div id="source" class="codebox"></div>
        <button type="button" class="button" id="editor-review" hidden>Review saved program</button>

        ${localPrediction && !compactExperiment ? predictionMarkup : ''}
        <div class="workbench-controls">
          <div class="actions">
            <button class="button primary" id="run" type="button">Run</button>
            <button class="button" id="stop" type="button" hidden>Stop</button>
            <button class="button" id="download-notebook" type="button">Download notebook</button>
          </div>
          <span class="editor-shortcuts" id="editor-shortcuts">Ctrl/⌘ + Enter to run · Esc then Tab to leave the editor</span>
        </div>
        <button type="button" class="button" id="work-recovery-link" hidden>Review save and recovery options</button>

        <p class="editor-note" id="draft-note" role="status" hidden></p>
      </div>
      <section class="workbench-card run-console" aria-labelledby="console-title">
        <h2 id="console-title" tabindex="-1">Console <span>GPGPU-Sim</span></h2>
        <p class="editor-note" id="run-status" role="status"></p>
        ${firstValue ? '<p id="first-run-empty" class="editor-note">Run your program to see what it prints here.</p>' : ""}
        <p class="editor-note" id="runtime-previous-note" hidden>Previous program output is shown. The current program has not run.</p>
        <pre id="run-output" tabindex="0" aria-label="Program output" hidden></pre>
        ${vectorAdd ? debugConsole + '<p id="map-observed" role="status" hidden></p>' : gridStride ? '<p id="stride-observed" role="status" hidden></p>' : transfers ? '<p id="transfer-observed" role="status" hidden></p>' : coalescing ? '<p id="coalescing-observed" role="status" hidden></p>' : divergence ? divergenceConsole : reduction ? reductionConsole : histogram ? histogramConsole : scan ? scanConsole : tiled ? tiledConsole : matmul ? matmulConsole : softmax ? softmaxConsole : gather ? gatherConsole : stencil ? stencilConsole : precision ? precisionConsole : syncDebug ? syncDebugConsole : fusion ? fusionConsole : mastery ? masteryConsole(slug) : ""}
        ${vectorAdd ? observedLaunchMarkup : ""}
        ${vectorAdd || transfers ? timelineMarkup(slug) : ""}
        <div id="runtime-recovery" hidden><p class="editor-note" id="runtime-recovery-note">Choose Reload lesson while online to load the current runner files. The page saves your code and prediction first. After the lesson reloads, click Run.</p><button class="button primary" id="reload-runner-files" type="button">Reload lesson</button><details id="runtime-error-details"><summary>File download details</summary><pre id="runtime-error" tabindex="0" role="region" aria-label="Runner file error"></pre></details></div>
        ${firstValue ? "" : `<div class="result-links" role="group" aria-label="Experiment context">
          <button type="button" class="trace-link" id="compare-prediction" aria-controls="prediction">Review prediction</button>
          ${mapped || transfers || coalescing || localPrediction ? "" : '<button type="button" class="trace-link" id="change-task" aria-controls="guided-task">Task · <span id="brief-title"></span></button>'}

        </div>`}
        <details id="ptx-panel" hidden><summary>Inspect compiled PTX</summary><pre id="ptx-output" tabindex="0" role="region" aria-label="Compiled PTX instructions"></pre></details>
      </section>
    </section>

    </div>
    ${firstValue ? `${firstValueInterpretation}
      <section class="reading lesson-explanation">
        <h2>What you have learnt</h2>
        <p>The host prepares data, launches the kernel and retrieves the result. The device runs the kernel using its own array. Compiling and loading make the instructions available. The launch submits the work. In the next lesson, several threads will share the work by writing to different elements.</p>
      </section>` : `<section class="reading lesson-explanation">
        ${transfers ? '<h2>When does a result need to come back?</h2><p>If another kernel will use out, it can read the same device buffer. Copy out back when Python needs to read it.</p>'
          : coalescing ? '<h2>Why layout matters</h2><p>Coalescing is about how lanes group memory accesses, not the values they calculate. A different kernel can improve the modeled grouping while preserving the transpose. Compare real hardware traffic in the optional GPU investigation.</p>' : `<h2>${divergence ? "Why mixed paths matter" : reduction ? "From partials to one sum" : histogram ? "What counts as evidence of a race?" : scan ? "From a running total to a destination" : tiled ? "What padding changes" : matmul ? "What the tiles reuse" : softmax ? "What the maximum shift preserves" : stencil ? "How each block supplies its own neighbors" : precision ? "Why addition order matters" : syncDebug ? "Separate missing values from barrier participation" : "Explain the authored examples"}</h2><p>${escape(lesson.explain)}</p>`}
        ${diagrams[slug] && !gridStride && !transfers && !coalescing && !localPrediction && !softmax && !gather && !stencil && !precision && !syncDebug ? '<p class="editor-note">Illustration of the starter program.</p>' + diagrams[slug] : ""}
        ${vectorAdd ? '<p>Next debugging challenge: <a href="#lesson/sync-debug">inspect a missing shared value and block synchronization</a> after you have learnt how threads cooperate.</p>' : ""}
        ${hardwareLocation(slug)}
      </section>`}
    ${cooperative?masteryReference(slug):''}
    <section class="lesson-resources" aria-label="Optional lesson resources">
      ${retiredTranscript ? `<details id="walkthrough" class="resource-details resource-row">
        ${resourceSummary("menu_book",retiredTranscript.title,"Read the original walkthrough")}
        <div id="walkthrough-transcript" class="resource-body">${retiredTranscript.stages.map(({title,narration})=>`<h3>${escape(title)}</h3><p>${escape(narration)}</p>`).join('')}</div>
      </details>` : ''}
      ${walkthrough ? `<details id="walkthrough" class="walkthrough resource-details resource-row">
        ${resourceSummary("smart_display",walkthrough.title,`${durationLabel(mediaDurations[slug])} · ${divergence?"Earlier fixture walkthrough, captions and transcript":reduction?"First add in an eight-thread block, captions and transcript":histogram?"Hot-bin example, captions and transcript":scan?"Seven keep flags, captions and transcript":tiled?"One value in the 8 × 8 tile, captions and transcript":matmul?"Second-pass padding, captions and transcript":softmax?"Maximum shift in one extreme row, captions and transcript":"Starter walkthrough, captions and transcript"}`)}<div class="resource-body">
        ${divergence?'<p>Recorded with the earlier grouped fixture (−1 through −32, then 33 through 64). The current experiment instead reorders the identical signed values used in Alternating signs; the lane counts and mask concept are unchanged.</p>':syncDebug?'<p>Recorded with the seven-output starter and fallback −1. An early return omits the shared write and leaves a missing producer even if the barrier releases. Exiting alone does not establish an invalid barrier. A still-live lane bypassing a common barrier is a separate hazard.</p>':""}
        <video data-walkthrough="${slug}" controls playsinline preload="none" width="960" height="540" aria-label="${escape(walkthrough.title)}" poster="${new URL(`./media/${slug}/poster.webp`,import.meta.url).href}">
          <source src="${new URL(`./media/${slug}/walkthrough.mp4`,import.meta.url).href}" type="video/mp4">
          <track src="${new URL(`./media/${slug}/captions.vtt`,import.meta.url).href}" kind="captions" srclang="en" label="English" default>
        </video>
        <details id="walkthrough-transcript" class="walkthrough-transcript"><summary>Read the transcript</summary>
          ${walkthrough.stages.map(({ title, narration }) => `<h3>${escape(title)}</h3><p>${escape(narration)}</p>`).join("")}
        </details></div>
      </details>` : ""}
      ${lessonReferences(slug)}

    <details id="native-investigation" class="native-card resource-row">
      ${resourceSummary("science","Further GPU investigation","Run or measure this example on an NVIDIA GPU")}<div class="resource-body">
      <p>${escape(lesson.native)}</p>
      ${slug==="mastery-gemm"?`<p><a class="button" href="${new URL('./gpu/native-gemm.py',import.meta.url).href}" download="native-gemm.py">Download native-gemm.py (unverified)</a></p>`:""}
      <p><a href="#gpu">Appendix A · GPU setup and tools</a></p>
    </div></details>
    </section>
    <section class="lesson-completion" aria-label="Lesson completion"><label class="completion-label"><input type="checkbox" id="complete" aria-describedby="completion-note" ${state.completed[slug]?"checked":""}> ${mastery ? "Mark reading complete" : "Mark lesson complete"}</label><p id="completion-note" role="status"></p></section>
    <nav class="lesson-footer" aria-label="Lesson sequence">
      <a class="lesson-card" href="${index>0?lessonURL(order[index-1]):'#course'}"><span class="lesson-direction">${index>0?'← Previous lesson':'Course overview'}</span><strong>${index>0?escape(lessons[order[index-1]].title):'Choose a lesson'}</strong></a>
      <a class="lesson-card lesson-next" href="${index<order.length-1?lessonURL(order[index+1]):'#course'}"><span class="lesson-direction">${index<order.length-1?'Next lesson →':'Course overview'}</span><strong>${index<order.length-1?escape(lessons[order[index+1]].title):'Choose a lesson'}</strong></a>
    </nav>
  </article>`;
  const find = (id) => main.querySelector(`#${id}`);
  find("walkthrough")?.addEventListener("toggle", ({ currentTarget }) => {
    if (!currentTarget.open) currentTarget.querySelector("video")?.pause();
  });
  const input = find("case");
  const draftNote = find("draft-note");
  const targetNote = find("target-note");

  const readingCase = savedReadingState()?.controls.find(([id]) => id === 'case')?.[1];
  const selectedCase = readingCase ?? state.cases[slug];
  if(!cooperative&&(localPrediction || softmax || gather || stencil || precision || syncDebug)) find(slug+'-choice').append(input.closest('label'));
  input.value = lesson.cases[selectedCase] ? selectedCase : defaultCaseIndex;
  let caseIndex = Number(input.value);
  let fixture = lesson.cases[caseIndex];
  let starter = standaloneProgram(starters[slug], fixture);

  function caseSource(record = state) {
    const kernel = record.drafts[slug] ?? starters[slug];
    const previous = record.programs[slug]?.[caseIndex];
    if (mastery) return previous ?? standaloneProgram(kernel, fixture);
    if (previous === undefined) return standaloneProgram(kernel, fixture);
    if (record.drafts[slug] === undefined) return previous;
    const parts = splitProgram(previous);
    return parts && parts.kernel.trimEnd() !== kernel.trimEnd() ? joinProgram(kernel, parts.host) : previous;
  }

  function restoredSource() {
    const legacyKernel = state.restoredDrafts[slug];
    return state.restoredPrograms[slug]?.[caseIndex] ?? (legacyKernel === undefined ? undefined : standaloneProgram(legacyKernel, fixture));
  }

  function updateRestore(message = "") {
    const isStarter = editor.source === starter;
    const legacy=migrateCudaImports(editor.source)!==editor.source;
    find('update-imports').hidden=!legacy;
    if(legacy)message='This saved program uses an older CUDA import. In Editor tools, choose Update CUDA imports to adapt it. Your other edits are kept.';
    find("restore").disabled = isStarter;
    find("undo-restore").hidden = !isStarter || restoredSource() === undefined;
    draftNote.textContent = message;
    draftNote.hidden = !message;
    targetNote.hidden = true;
  }

  let shownSource = caseSource();
  function saveEditor(message) {
    const source = editor.source;
    const parts = splitProgram(source);
    const before = splitProgram(shownSource);
    if (!mastery && parts && parts.kernel !== before?.kernel) work.change(['drafts',slug],parts.kernel);
    work.change(['programs',slug,String(caseIndex)],source,{displayed:shownSource,hostChanged:mastery || !parts || parts.host !== before?.host,exactProgram:mastery});
    shownSource = source;
    updateRestore(message);
    runner.reset();
  }

  let viewTrace, timeline;
  let updateFirstValue;
  const editor = mountProgramEditor(find("source"), caseSource(), () => saveEditor(), () => runner.start());
  const runner = attachRunner(main, {
    onDisplay: () => { viewTrace?.update(); updateFirstValue?.(); timeline?.update(); },
    captureTrace:vectorAdd || transfers,
    validate: mastery ? source=>admitMastery(slug,fixture,source).error : undefined,
    getSource: () => editor.source,
    getCase: () => fixture.id,
    filename: `${slug}.py`,
    getResult: () => state.results[slug]?.[caseIndex],
    saveResult: result => work.change(["results",slug,String(lesson.cases.findIndex(c=>c.id===result.caseId))],result),
  });
  if(vectorAdd || transfers)timeline=mountTimeline(find("execution-timeline"),{runState:runner.read,source:()=>editor.source,caseId:()=>fixture.id});
  activeRunner = runner;
  activeEditor = editor;
  updateRestore(editor.source === starter ? "" : "A saved edit is open.");

  const prediction = find('prediction');
  function caseAnswer(record) {
    return record.caseAnswers?.[slug]?.[fixture.id] ?? (lesson.cases.length === 1 ? record.predictions[slug] : '') ?? '';
  }
  function syncPrediction() {
    const compare = find('compare-prediction');
    if (compare) compare.textContent = prediction.value ? (vectorAdd ? 'Compare with my notes' : 'Compare with my case notes') : 'Review prediction';
  }
  function openPrediction() {
    prediction.value = caseAnswer(state);
    syncPrediction();
    find('prediction-label').textContent = firstValue ? 'Predict before you run (optional)'
      : gridStride || vectorAdd ? 'Your prediction'
      : localPrediction ? 'Output prediction · '+fixture.label
      : (mapped?'Your prediction · ':'Your prediction · Starter case: ')+fixture.label;
    if (!modeled) find('prediction-prompt').textContent = caseQuestion(slug,lesson,fixture);
    const earlier = state.predictions[slug];
    find('earlier-prediction').hidden = !earlier || (lesson.cases.length === 1 && !Object.hasOwn(state.caseAnswers?.[slug] ?? {},fixture.id));
    find('legacy-answer').value = earlier ?? '';
  }
  openPrediction();
  prediction.oninput = () => {
    syncPrediction();
    work.change(['caseAnswers',slug,fixture.id],prediction.value);
    if (state.predictions[slug]) find('earlier-prediction').hidden = false;
  };
  lessonView = {
    editorNotice: find("editor-review"),
    snapshot: () => ({
      slug, index: caseIndex, caseId:fixture.id, context: lesson.title + ' · ' + fixture.label,
      program: editor.source, savedProgram: caseSource(work.confirmed),
      answer: prediction.value, savedAnswer: caseAnswer(work.confirmed),
    }),
    apply(version) {
      work.refresh(['drafts','programs','predictions','caseAnswers','restoredDrafts','restoredPrograms','results']);
      if (work.dirty || work.saving || work.error) return;
      if (version.answer !== version.savedAnswer) { prediction.value = version.savedAnswer; syncPrediction(); }
      if (version.program !== version.savedProgram) {
        shownSource = version.savedProgram;
        editor.reset(shownSource);
        updateRestore('The reviewed program is open.');
        runner.reset();
      } else prediction.focus();
      latestReview.reset();
      updateSaveStatus();
    },
  };
  lessonView.editorNotice.onclick = latestReview.open;

  function showLine(text, options) {
    if (editor.reveal(text, options)) {
      find("editor-tools").open = false;
    } else {
      targetNote.textContent = "That line has changed in your draft.";
      targetNote.hidden = false;
    }
  }

  find("show-target").addEventListener("click", () => showLine(lesson.sourceTarget));
  find("show-main").addEventListener("click", () => showLine("def main(", { align: "start" }));
  find('update-imports').addEventListener('click',()=>{
    editor.replace(migrateCudaImports(editor.source));find('editor-tools').open=false;
    updateRestore('CUDA imports updated. Your other edits are kept. Ctrl/⌘ + Z restores the previous code.');
  });
  find("restore").addEventListener("click", () => {
    work.change(['restoredPrograms',slug,String(caseIndex)],editor.source);
    find("editor-tools").open = false;
    editor.reset(starter);
    saveEditor("The starter is open. Use Undo restore in Editor tools to recover your edit.");
  });
  find("undo-restore").addEventListener("click", () => {
    const source = restoredSource();
    if (Object.hasOwn(state.restoredPrograms[slug] ?? {}, caseIndex)) work.change(['restoredPrograms',slug,String(caseIndex)],undefined);
    else work.change(['restoredDrafts',slug],undefined);
    find("editor-tools").open = false;
    editor.reset(source);
    saveEditor("Your previous edit is open.");
  });

  function selectCase(index, preferred) {
    input.value = String(index);
    latestReview.reset();
    caseIndex = Number(input.value);
    work.refresh(['drafts','programs','restoredDrafts','restoredPrograms','results','caseAnswers','predictions','preparations']);
    fixture = lesson.cases[caseIndex];
    starter = standaloneProgram(starters[slug], fixture);
    work.change(['cases',slug],caseIndex);
    shownSource = caseSource();
    editor.reset(shownSource, {focus:false});
    openPrediction();
    lessonView.guide.forCase(preferred);
    updateSaveStatus();
    updateRestore(editor.source === starter ? "" : "A saved edit is open.");
    runner.reset();
  }
  input.onchange = () => selectCase(Number(input.value),find('guided-task').value === 'explore' ? 'explore' : undefined);
  const view = lessonView;
  lessonView.guide = mountGuide({slug,lesson,work,find,selectCase,
    snapshot:()=>({fixture,starter,source:editor.source,saved:caseSource(work.confirmed),
      caseProgram:work.confirmed.programs[slug]?.[caseIndex] ?? null,
      sharedKernel:work.confirmed.drafts[slug] ?? null}),
    active:()=>lessonView === view,
    replace:(target,retainKernel,options)=>{
      work.change(['drafts',slug],target.sharedKernel ?? undefined,{retainPrevious:retainKernel});
      work.change(['programs',slug,String(caseIndex)],target.caseProgram ?? undefined,{exactProgram:true,hostChanged:true});
      shownSource = target.program;
      editor.reset(shownSource,options);
      updateRestore();
      runner.reset();
    },
    reveal:line=>{if(!editor.reveal(line)) {find('editor-tools').open=true;showLine(line);}},
    inline:firstValue, undoOnly:vectorAdd,
    choicesLabel:mapped || transfers || coalescing || localPrediction ? 'Other guided tasks' : undefined,
    compactExperiment,
    readingTask:savedReadingState()?.controls.find(([id])=>id==='guided-task')?.[1] ?? (mastery ? undefined : mapped || transfers || coalescing || localPrediction ? 'explore' : undefined),
  });

  if(cooperative)find('mastery-task-jump').onclick=()=>{
    const heading=find('guided-title');heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});
  };
  find('change-task')?.addEventListener('click',()=>find('guided-task').focus());
  // Keep the question and its evidence in view if a soft keyboard shrinks the viewport.
  function alignPrediction() {
    if(document.activeElement!==prediction)return;
    const viewport=window.visualViewport;
    const labelTop=find('prediction-label').getBoundingClientRect().top;
    const answerTop=prediction.getBoundingClientRect().top;
    const room=viewport?.height ?? window.innerHeight;
    const top=answerTop-labelTop+64<=room ? labelTop : find('prediction-prompt').getBoundingClientRect().top;
    window.scrollBy(0,top-(viewport?.offsetTop ?? 0)-8);
  }
  function focusPrediction() {
    prediction.focus({preventScroll:true});
    alignPrediction();
    window.visualViewport?.addEventListener('resize',alignPrediction);
  }
  const releasePrediction=()=>window.visualViewport?.removeEventListener('resize',alignPrediction);
  if (!firstValue) {
    prediction.addEventListener('blur',releasePrediction);
    window.addEventListener('cuda-python-lab:lesson-changed',releasePrediction,{once:true});
    find('compare-prediction').onclick=focusPrediction;
    if (compactExperiment) find('continue-to-prediction').onclick=focusPrediction;
  }
  find('work-recovery-link').onclick=()=>control('work-status').focus();
  if (firstValue) {
    mountFirstValueTrace(find('walkthrough'),defaultProgram);
    mountFirstValueInterpretation(main);
    const knownPrograms = firstValuePrograms(defaultProgram);
    const prompt = find('prediction-prompt');
    const interpretation = find('first-run-interpretation');
    updateFirstValue = () => {
      const program = knownPrograms.get(editor.source);
      const question = firstValuePrediction(program);
      if (prompt.textContent !== question) prompt.textContent = question;
      const {busy, failure, result} = runner.read();
      find('first-run-empty').hidden = busy || failure || Boolean(result);
      const current = !busy && !failure && result?.source === editor.source && result.caseId === fixture.id;
      const note = current ? firstValueRunNote(program,result) : '';
      interpretation.hidden = !note;
      if (interpretation.textContent !== note) interpretation.textContent = note;
    };
    updateFirstValue();
  } else if (transfers) {
    viewTrace=mountTransferTrace({find,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,
      runState:runner.read,canApply:view.guide.canApply,apply:view.guide.applyProgram,
      onApplied:()=>view.guide.forCase('explore'),casePrompt:()=>caseQuestion(slug,lesson,fixture)});
    view.trace=viewTrace;
  } else if (coalescing) {
    viewTrace=mountCoalescing({find,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (divergence) {
    viewTrace=mountDivergence({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read,canApply:view.guide.canApply,apply:view.guide.applyProgram,onApplied:()=>view.guide.forCase('explore')});
    view.trace=viewTrace;
  } else if (reduction) {
    viewTrace=mountReduction({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (histogram) {
    viewTrace=mountHistogram({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (scan) {
    viewTrace=mountScan({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (tiled) {
    viewTrace=mountTiled({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (matmul) {
    viewTrace=mountMatmul({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (softmax) {
    viewTrace=mountSoftmax({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (gather) {
    viewTrace=mountGather({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (stencil) {
    viewTrace=mountStencil({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (precision) {
    viewTrace=mountPrecision({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (syncDebug) {
    viewTrace=mountSyncDebug({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (fusion) {
    viewTrace=mountFusion({find,lesson,starter:()=>starter,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (mastery) {
    viewTrace=mountMastery({find,slug,fixture:()=>fixture,source:()=>editor.source,runState:runner.read});
    view.trace=viewTrace;
  } else if (mapped) {
    const mountMap = gridStride ? mountGridStride : mountThreadMapper;
    viewTrace=mountMap({root:find('trace-title').closest('section'),starter:()=>starter,
      practical:find(gridStride?'stride-proposal':'map-inputs'),debugPanel:find('debug-comparison'),observation:find(gridStride?'stride-observed':'map-observed'),launchPanel:find('observed-launch-panel'),
      source:()=>editor.source,fixture:()=>fixture,runState:runner.read,
      canApply:view.guide.canApply,apply:view.guide.applyProgram,undoControl:find('undo-prepare'),
      onApplied:()=>view.guide.forCase('explore'),
      reviewUndo:()=>{find('program-options').open=true;find('undo-prepare').focus();},
      onPredictionContext({question,evidence}) {
        find('prediction-prompt').textContent = question;
        find('prediction-evidence').textContent = evidence;
        find('prediction-evidence').hidden = !evidence;
      },
      reveal:(line,options)=>editor.reveal(line,options),predict:focusPrediction,consoleFocus:()=>find('console-title').focus()});
    view.trace=viewTrace;
  }
  find("download-notebook").addEventListener("click", () => {
    const source = editor.source;
    const notebook = mastery ? masteryNotebook({lesson,source,fixture,runtime:notebookRuntime}) : makeNotebook({slug, lesson, kernel:starters[slug], source, fixture, selectedTask:vectorAdd ? undefined : find("guided-task").value, runtime:notebookRuntime});
    download(`${slug}.ipynb`, JSON.stringify(notebook, null, 2), "application/json");
  });
  find("backup-work").onclick = exportLearnerWork;
  find("download-source").addEventListener("click", () => {
    download(`${slug}.py`, mastery ? editor.source : migrateCudaImports(editor.source), "text/x-python");
  });
  find("complete").addEventListener("change", () => {
    work.change(['completed',slug],find("complete").checked);
    updateNav(slug);
  });
}

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.download = name;
  anchor.href = url;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Let the browser claim the blob even when compilation or storage work is busy.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function route(moveFocus = false) {
  if (location.hash === "#main") return;
  const requested = location.hash.slice(1);
  const slug = requested.startsWith("lesson/") ? requested.slice(7) : requested;
  const section = requested.startsWith("course/") ? requested.slice(7) : null;
  const page = section!==null || requested==='' ? "course" : slug === "course" || slug === "gpu" || slug === "compiler" || order.includes(slug) ? slug : order[0];
  for (const video of main.querySelectorAll("video")) video.pause();
  dispatchEvent(new Event("cuda-python-lab:lesson-changed"));
  latestReview.reset();
  lessonView = undefined;
  activeEditor?.destroy();
  activeEditor = null;
  activeRunner?.dispose();
  activeRunner = null;
  work.refresh();
  activePage=page;
  updateNav(page);
  if (page === "course") showCourse();
  else if (page === "gpu") showGpu();
  else if (page === "compiler") {
    main.innerHTML=compilerLabHTML();
    document.querySelector("#download-compiler-notebook").addEventListener("click",()=>download("first-launch-mlir.ipynb",JSON.stringify(compilerNotebook(notebookRuntime),null,2),"application/json"));
  }
  else if(page===benchmarkRoute||isAICalculated(page)||isJetson(page)||isDistributed(page)) showCalculatedLesson(page);
  else showLesson(page);
  (main.querySelector('.first-value-lesson .workbench-controls')?.parentElement ?? main.querySelector('.prediction') ?? main).append(workPanel);
  updateSaveStatus();
  document.title = page === "course" ? "CUDA Python Lab" : `${lessons[page]?.title ?? (page === "compiler" ? "First-launch compiler lab" : "Appendix A")} · CUDA Python Lab`;
  if (moveFocus) {
    courseNav.open = false;
    syncCourseNav();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  if(section)requestAnimationFrame(()=>document.getElementById(section)?.scrollIntoView({block:"start"}));
}

document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});

try {
  const response = await fetch(new URL("./starters.json",import.meta.url));
  if (!response.ok) throw new Error("Could not load the starter kernels.");
  starters = await response.json();
  route();
  registerReadingState({flush:async () => {
    do { await work.flush(); } while (work.saving && !work.error);
    if (work.error || work.dirty) throw Error('Learner work could not be saved. Export it or retry.');
  }});
  restoreReadingState();
  window.addEventListener("hashchange", () => route(true));
} catch (error) {
  main.textContent = error.message;
}

addEventListener('storage',async event=>{
  if (event.key !== workKey && event.key !== null) return;
  await work.observe();
  if (activePage) updateNav(activePage);
});
const header=document.querySelector('.site-header');
new ResizeObserver(()=>document.documentElement.style.setProperty('--course-header-height',header.getBoundingClientRect().height+'px')).observe(header);
