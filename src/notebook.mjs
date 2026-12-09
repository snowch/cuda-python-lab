import {mapPrediction,vectorPrograms} from "./thread-map-model.mjs";
import {firstValuePrograms,firstValuePrediction} from "./first-value-model.mjs";
import {strideEvidenceIndex, stridePrediction, stridePrograms} from "./grid-stride-model.mjs";
import {supportedTransfers} from "./transfer-model.mjs";
import {transposePrediction} from "./coalescing-model.mjs";
import {caseQuestion, histogramProgramQuestion, tiledProgramQuestion, edits, fusionQuestion, fusionVariant, gatherQuestion, gatherVariant, guides, matmulQuestion, matmulVariant, precisionQuestion, precisionVariant, softmaxQuestion, softmaxVariant, stencilQuestion, stencilVariant, syncDebugQuestion, syncDebugVariant, variant} from "./guided-experiments.mjs";
import {standaloneProgram} from "./host-program.mjs";
import {migrateCudaImports} from "./source-migration.mjs";

const markdown = source => ({cell_type:"markdown", metadata:{}, source});
const code = (source, metadata = {}) => ({cell_type:"code", metadata, source, execution_count:null, outputs:[]});

// Only the authored edits have a numerical oracle. All references come from the fixture.
function objective(slug, fixture, changes) {
  const {buffers, expected} = fixture;
  const inputs = buffers.values?.values;
  let values = expected, policy = slug === "softmax" ? "probabilities" : "values";
  const prints = [];
  for (const edit of changes) {
    switch (edit) {
      case "tinyTwo": values = [11,22,0]; break;
      case "write73": values = [73]; break;
      case "originalHost": prints.push(buffers.out.values); break;
      case "bytes": prints.push([buffers.x.values.length * 4, buffers.y.values.length * 4, expected.length * 4]); break;
      case "column": prints.push(Array.from({length:8}, (_, i) => expected[i * buffers.out.shape[1]])); break;
      case "counts": prints.push([expected.slice(0,32), expected.slice(32)].map(block => block.filter(x => x < 0).length)); break;
      case "coordinate": prints.push([inputs[2 * buffers.values.shape[1]]]); break;
      case "plain": policy = "race"; break;
      case "unshift": {
        policy = "overflow";
        const width = buffers.values.shape[1];
        values = inputs.map((x, i) => {
          const row = Math.floor(i / width) * width;
          const sum = inputs.slice(row, row + width).reduce((total, v) => total + Math.exp(v), 0);
          const probability = Math.exp(x) / sum;
          return Number.isNaN(probability) ? null : probability;
        });
        break;
      }
      case "direct": values = inputs.slice(0, fixture.scalars.n); break;
      case "halo": values = expected.map((x, i) => i && i % fixture.threads[0] === 0 ? x - inputs[i-1] : x); break;
      case "regroup": policy = "precision"; values = buffers.a.values.map((a,i) => a + buffers.c.values[i] + buffers.b.values[i]); break;
      case "sentinel": values = expected.map(x => x === -1 ? -9 : x); break;
    }
  }
  if (changes.includes("sumRows")) prints.push(Array(buffers.out.shape[0]).fill(policy === "overflow" ? null : 1));
  if (changes.includes("finite")) prints.push("False");
  return {values, policy, prints};
}

function nativeText(text) {
  return text.replaceAll("in the Console", "under the program cell").replaceAll("two Console runs", "two cell outputs")
    .replaceAll("one simulator outcome of a race", "one native observation of a race")
    .replaceAll("In the same program, change", "In this cell, change");
}

function gridStrideExport(program, fixture) {
  const reference = `**Starter case (reference only)** · ${fixture.label} · \`${fixture.id}\``;
  const heading = "**Current exported launch (from source)**";
  const {question} = stridePrediction(program);
  if (!program) {
    return {
      identity: `${reference}\n\n${heading} · Inspect the launch in your custom Python.`,
      prediction: question,
    };
  }

  const {n, blocks, width, stride, rule, launch, kind, model} = program;
  const strideRule = rule === "grid" ? "total threads in the grid" : "threads per block";
  const purpose = kind === "count" ? "counts visits to each index" : "multiplies each input by two";
  const identity = `${reference}\n\n${heading} · ${n} elements · ${blocks} blocks × ${width} threads · stride ${stride} (${strideRule}). \`${launch}\` ${purpose}.`;
  const loop = "Each thread starts at its global index. The stride is the step to the next index. The loop visits indices below the array length.";
  const operation = kind === "count"
    ? "The output starts at zero. Each visit uses `cuda.atomic.add` to add one and preserve increments from different threads. The printed counts describe this separate run of the counting kernel."
    : "Each visit writes twice the input at that index." +
      (model.repeated ? " Repeated writes of the same value can hide overlapping visits in the printed array." : "");
  const outputQuestion = kind === "multiply" ? ` What value will the program print at out[${strideEvidenceIndex(n)}]?` : "";
  return {identity, introduction: `${loop} ${operation}\n\n`, prediction: question + outputQuestion};
}

export function makeNotebook({slug, lesson, kernel, source, fixture, selectedTask, runtime}) {
  const phases = guides[slug];
  const catalog = {lesson:slug, exportedCase:fixture.id, exported:migrateCudaImports(source),
    selectedTask:phases.find(t => t.id === selectedTask && t.fixture === fixture.id)?.id ?? null,
    cases:{}, tasks:{}, edits:{}};
  for (const f of lesson.cases) {
    const {shape, dtype} = f.buffers[f.output];
    catalog.cases[f.id] = {label:f.label, shape, dtype, expected:f.expected, starter:standaloneProgram(kernel,f)};
  }
  for (const task of phases) {
    const f = lesson.cases.find(c => c.id === task.fixture);
    const targetEdits = task.returnsStarter ? [] : [...task.before, ...task.after];
    const entry = {case:task.fixture, kind:task.kind, before:task.before, after:task.after,
      restore:Boolean(task.returnsStarter), objective:objective(slug, f, targetEdits)};
    if (task.kind === "run" && (task.after.length || task.returnsStarter)) {
      entry.startingObjective = objective(slug, f, task.before);
    }
    catalog.tasks[task.id] = entry;
    for (const id of [...task.before,...task.after]) catalog.edits[id] = edits[id];
  }
  function program(caseId, taskId, body) {
    return code(`%%experiment ${slug} ${caseId} ${taskId}\n${body}`, {cuda_lab:{case:caseId, task:taskId}});
  }
  const exportedStarter = standaloneProgram(kernel,fixture);
  const vectorProgram = slug === "vector-add" ? vectorPrograms(exportedStarter,fixture).get(source) : undefined;
  const vectorExportIdentity = slug === "vector-add"
    ? `**Starter case (reference only)** · ${fixture.label} · \`${fixture.id}\`\n\n**Current exported launch (from source)** · ${vectorProgram
      ? `${vectorProgram.blocks} ${vectorProgram.blocks===1?'block':'blocks'} × ${vectorProgram.width} ${vectorProgram.width===1?'thread':'threads'}`
      : 'Not inferred for custom Python. Inspect the launch in your exported program.'}`
    : undefined;
  const strideExport = slug === "grid-stride"
    ? gridStrideExport(stridePrograms(exportedStarter, fixture).get(source), fixture)
    : undefined;
  const transferProgram = slug === "transfers" ? supportedTransfers(exportedStarter,fixture).get(source) : undefined;
  const transferIdentity = slug === "transfers"
    ? `**Starter case (reference only)** · ${fixture.label} · \`${fixture.id}\`

**Current exported program** · ${transferProgram
      ? `${transferProgram.launches} ${transferProgram.launches===1?'launch':'launches'} · ${transferProgram.format==='counts'?(transferProgram.policy==='every'?'Copy on every launch':'Keep data on the GPU'):'Starter copy policy'}`
      : 'Custom Python; read its copy calls and launch before predicting.'}`
    : undefined;
  const editedMatrixOrArray = ["first-value","matmul","softmax","gather","stencil","precision","sync-debug","fusion"].includes(slug) && source !== exportedStarter;
  const editedIdentity = editedMatrixOrArray
    ? `**Starter case (reference only)** · ${fixture.label} · \`${fixture.id}\``
    : undefined;
  const exportIdentity = vectorExportIdentity ?? strideExport?.identity ?? transferIdentity ?? editedIdentity;
  const vectorFoundations = slug === "vector-add" ? `## From the first lesson to three additions (fixed worked example)

In the first lesson, one GPU thread ran the kernel. For three additions, use input arrays a = [1, 2, 3] and b = [10, 20, 30], output out initially [0, 0, 0], and array length n = 3. A block groups threads; the grid is all blocks in a launch. The first launch bracket counts blocks and the second counts threads per block: \`kernel[2, 2](a, b, out, 3)\` launches 2 blocks of 2 threads. The CPU launches the grid on the GPU. Logical indices do not depend on physical block placement.

Block numbers start at zero; local thread numbers restart at zero in each block. Local thread 0 occurs twice, so using just its local number duplicates work on position 0. In this one-dimensional example (x direction), \`cuda.blockIdx.x\` is the block number, \`cuda.blockDim.x\` the threads per block, and \`cuda.threadIdx.x\` the local thread number. Count earlier threads and add the local number: \`i = cuda.blockIdx.x * cuda.blockDim.x + cuda.threadIdx.x\`. Block 1, local thread 0, gives 1 × 2 + 0 = 2. \`cuda.grid(1)\` calculates this index; 1 means one-dimensional indexing, not one thread or block.

The four launched threads have indices 0–3; the three array positions have indices 0–2. The bounds guard \`i < n\` allows valid threads to read a[i], b[i] and write their sum to out[i]. Thread 3 fails the guard and accesses neither input nor output. With too few launched threads, an output can have no launched owner at all: no thread evaluates its guard for that position.

This is the fixed 2 × 2 starter example, not a description of your exported program if you changed its launch, inputs or kernel. Predict using the actual source and case below.

Compare the printed GPU array with the three input sums. If a position is still at its initial value, use the launch dimensions to check whether it has a thread.


` : "";
  let exportedPrediction = slug === "coalescing"
    ? '**Predict the output of your exported program.** ' + transposePrediction(fixture.scalars.rows,fixture.scalars.cols,
      source===exportedStarter?"starter":source===variant(exportedStarter,["column"])?"slice":"custom") +
      " The printed values do not measure memory sectors."
    : slug === "divergence" && source !== exportedStarter && source !== variant(exportedStarter,["counts"])
      ? "**Predict the output of your exported program.** Your open program differs from the current controlled starter. Inspect its inputs and launch before predicting its printed values. The checker does not certify the old or custom source against a new task."
      : slug === "reduction" && source !== exportedStarter
        ? "**Predict the output of your exported program.** Does your edited program still produce one partial per block? Inspect its inputs, launch and synchronization before predicting its result."
        : predict(fixture);
  if (slug === "histogram") {
    exportedPrediction = "**Predict the output of your exported program.** " + histogramProgramQuestion(source,exportedStarter);
  }
  if (slug === "first-value") {
    exportedPrediction = "**Predict the output of your exported program.** " + firstValuePrediction(firstValuePrograms(exportedStarter).get(source));
  }
  if (slug === "tiled-transpose") {
    exportedPrediction = "**Predict the output of your exported program.** " + tiledProgramQuestion(source,exportedStarter,lesson,fixture);
  }
  if (slug === "scan" && source!==exportedStarter) {
    exportedPrediction = "**Predict the output of your exported program.** What running totals do you expect your edited program to print? Compare with the ordinary CPU prefix sums.";
  }
  if (slug === "transfers") {
    const question = transferProgram?.format==='counts'
      ? 'Predict the two logical byte counts printed by this program, then predict the final array. Count the actual copy calls rather than kernel reads and writes. The notebook checks the returned array against the starter reference; inspect the printed byte counts yourself.'
      : transferProgram?.format==='sizes'
        ? 'Predict the three printed array sizes in bytes and the final array.'
        : transferProgram
          ? caseQuestion(slug,lesson,fixture) + ' Predict the final printed array.'
          : 'What does your edited program print? Follow its copy calls and kernel before predicting totals.';
    exportedPrediction = "**Predict the output of your exported program.** " + question;
  }
  if (slug === "divergence" && (source===exportedStarter || source===variant(exportedStarter,["counts"]))) {
    exportedPrediction = "**Predict the output of your exported program.** What are its first two output values? " +
      (source===exportedStarter ? "The starter prints the array, not per-block counts. Which warps contain both paths?" :
        "Predict the printed negative counts for Blocks 0 and 1. Which warps contain both paths?") +
      " The source mask is not an instruction timing measurement.";
  }
  if (slug === "vector-add") {
    const context = mapPrediction(vectorProgram);
    exportedPrediction = "**Predict the output of your exported program.** " + context.question + " " + context.evidence;
  }
  if (strideExport) {
    exportedPrediction = (strideExport.introduction ?? "") +
      "**Predict the output of your exported program.** " + strideExport.prediction;
  }
  if (slug === "matmul") {
    exportedPrediction = "**Predict the output of your exported program.** " +
      matmulQuestion(matmulVariant(source,exportedStarter,fixture.scalars),lesson,fixture);
  }
  if (slug === "softmax" && source !== exportedStarter) {
    exportedPrediction = "**Predict the output of your exported program.** " +
      softmaxQuestion(softmaxVariant(source,exportedStarter),lesson,fixture) + "\n\n" + predict(fixture);
  }
  if (slug === "gather" && source !== exportedStarter) {
    exportedPrediction = "**Predict the output of your exported program.** " +
      gatherQuestion(gatherVariant(source,exportedStarter),lesson,fixture) + "\n\n" + predict(fixture);
  }
  if (slug === "stencil" && source !== exportedStarter) {
    exportedPrediction = "**Predict the output of your exported program.** " +
      stencilQuestion(stencilVariant(source,exportedStarter,fixture.id),lesson,fixture) + "\n\n" + predict(fixture);
  }
  if (slug === "precision" && source !== exportedStarter) {
    exportedPrediction = "**Predict the output of your exported program.** " +
      precisionQuestion(precisionVariant(source,exportedStarter),lesson,fixture);
  }
  if (slug === "fusion") {
    exportedPrediction = "**Predict the output of your exported program.** " + fusionQuestion(fusionVariant(source,exportedStarter),lesson,fixture);
  }
  if (slug === "sync-debug") {
    const kind=syncDebugVariant(source,exportedStarter);
    exportedPrediction = "**Predict the output of your exported program.** " + syncDebugQuestion(kind,lesson,fixture);
    if(kind && kind!=="starter")exportedPrediction += "\n\n" + predict(fixture);
  }
  const syncFoundations = slug === "sync-debug" ? "## Fixed two-block worked example\n\nThis example describes the starter geometry; use your actual exported source for any changed launch. Two blocks of four threads launch. Each block owns four private shared slots. Local lane 2 in Block 1 has global i = 4 × 1 + 2 = 6: it writes slot[2]. The next slot is (2 + 1) % 4 = 3; lane 3 wraps to slot[0]. Threads with i >= n write a fallback and reach cuda.syncthreads() before skipping their output store. All four threads must reach the barrier in this algorithm; the barrier orders writes before reads within their block, not between blocks. A barrier cannot initialize a missing value. If lane 3 exits before writing slot[3] in the partial case, lane 2 lacks its source value. CUDA block barriers wait for non-exited threads to reach the same call or exit; exit alone is not proof of an invalid barrier. Omitting only the write while all four reach the barrier still leaves the value missing. Separately, imagine all four write their slots but only lanes with i < n call the common barrier while lane 3 remains live and does other work instead. That live nonuniform participation is a synchronization hazard even with all slots supplied. These examples are conceptual only; do not execute them or predict a barrier outcome or defined faulty result.\n\n" : "";
  function predict(f) { return '**Predict for the starter case.** ' + caseQuestion(slug,lesson,f); }
  const tolerance = slug === "softmax"
    ? "Float32 exponentials and parallel sums can round slightly differently. Each probability has absolute tolerance 1e-7 plus relative tolerance 1e-5 times the reference magnitude. Stable row sums must be within 2e-6 of one."
    : "These small integer or exactly representable float32 fixture results use zero absolute and relative tolerance.";
  const cells = [
    markdown(`# ${lesson.title}\n\n${lesson.summary}\n\n${exportIdentity ?? `**Your exported case** · ${fixture.label}`}\n\n${vectorFoundations}${syncFoundations}${exportedPrediction}\n\nRun **Set up this notebook** once per kernel session. Then run **Your exported program**, or go straight to a numbered experiment. Each program cell contains its own kernel, inputs and launch. Shift+Enter runs that cell and checks that run’s returned array. The first line names the lesson, case and task. Leave it in place when editing Python below it.\n\nEach numbered task opens with its own starting code, including any required earlier edits. If the task calls for a change, running this code checks the starting result. Make the edit and rerun the cell to check the changed program. ${slug !== "vector-add" ? 'To switch cases, run the cell under that case’s heading. ' : ''}To keep two versions, duplicate the cell before editing. Output belongs to the last execution of that cell. Rerun after each edit.`),
    markdown(`## Set up this notebook\n\nUse a Python 3 IPython kernel in Jupyter or Colab. Reading the file and inspecting the references work offline. Executing CUDA programs needs an NVIDIA GPU and a working native backend. In Colab, choose **Runtime → Change runtime type → GPU** if one is available. For local Linux or Jetson, select the kernel for your CUDA environment.\n\nRun the setup cell below to see the Python, architecture, compiler, driver, runtime and device it detects. For a fresh compatible CUDA 12 environment, review the package plan first in a separate cell:\n\n\`\`\`python\n%pip install --dry-run "numba-cuda-mlir[cu12]==0.6.0" "numpy>=1.26,<2.5"\n\`\`\`\n\nIf the plan fits your environment, repeat without \`--dry-run\`, restart the kernel and rerun setup. Installation needs package access or an offline wheelhouse. On Jetson, record JetPack and check the ARM64 wheels against your Python and system CUDA versions before installing. A compatible wheel alone does not establish device support.\n\nTo recover a starting program, run \`print(lab_start("CASE", "TASK"))\` in a new cell, using the two IDs after the lesson name on its first line. Copy the printed Python into a duplicate of the program cell. Your original edits stay in place.`),
    code(`# Register the offline experiment runner and check this environment.\n${runtime.trimEnd()}\n\nLAB = json.loads(${JSON.stringify(JSON.stringify(catalog))})\nget_ipython().register_magic_function(run_experiment, "cell", "experiment")\nNATIVE_READY = lab_preflight()\n`, {jupyter:{source_hidden:true}, collapsed:true, tags:["setup"]}),
    markdown(`## Your exported program\n\n${exportIdentity ?? `**${fixture.label}** · \`${fixture.id}\``}\n\n${catalog.selectedTask ? "Selected task at export: **" + phases.find(t => t.id === catalog.selectedTask).title + "**. " : ""}This copy contains the open editor text, including host changes. Recognized legacy CUDA imports are adapted for the native backend. ${slug !== "vector-add" ? 'The numbered experiments and starter cases use course source. Other saved case edits stay in your browser.' : 'The numbered experiments use course source.'} Use **Editor tools → Export all learner work** there for a full backup.\n\nThe checker compares a recognized program with its case reference. For custom code it shows a starter comparison and leaves the custom objective unassessed. Shape and dtype must match exactly. ${tolerance} To supply a result, assign the returned NumPy array to \`actual\` in the program.`),
    program(fixture.id, "exported", catalog.exported),
  ];
  const covered = new Set();
  for (const task of phases) {
    if(slug==="grid-stride" && task.id==="visits")cells.push(markdown("## Optional larger launches and overlap investigation\n\nAfter the nine-element experiment, compare strides and coverage in larger examples."));
    const f = lesson.cases.find(c => c.id === task.fixture);
    const start = variant(catalog.cases[f.id].starter,task.before);
    const prior = task.before.length ? "This copy includes the prerequisite edit." : "Start with the supplied case program.";
    const taskPrediction = slug === "first-value"
      ? "**Predict for this task.** " + (task.id === "copy" ? "Which line creates the device copy of out_host?"
        : task.id === "host" ? "After adding the second print, what are the copied result and the original CPU array?"
        : task.id === "write" ? "After changing the store to 73, what does the Console print and what stays unchanged?"
        : "What does the supplied program print after copying back?")
      : slug === "grid-stride"
      ? "**Predict for this task.** " + (task.id === "overlap" ? "With 8 launched threads and stride 4, what is the first shared index of global threads 3 and 7?"
        : stridePrediction(stridePrograms(catalog.cases[f.id].starter,f).get(variant(start,task.after))).question)
      : slug === "vector-add"
      ? "**Predict " + (task.after.length ? "after the edit" : "the starter") + ".** " +
        mapPrediction(vectorPrograms(catalog.cases[f.id].starter,f).get(variant(start,task.after))).question
      : slug === "histogram" && task.id === "race"
      ? "**Predict after the edit.** Which bins can lose updates? Record the observed counts and total; no single result is guaranteed."
      : slug === "histogram" && task.id === "restore"
      ? "**Predict after restoring the atomic update.** What are all four corrected counts and their total? Compare with the observation from the plain run."
      : slug === "tiled-transpose" && task.kind === "run"
      ? "**Predict after the requested change.** " + tiledProgramQuestion(variant(start,task.after),catalog.cases[f.id].starter,lesson,f)
      : slug === "coalescing"  && task.kind === "reason"
      ? "**Predict from addresses.** Calculate sectors from the supplied word offsets, not the program output."
      : predict(f);
    const number=slug==="first-value"||slug==="grid-stride"?phases.indexOf(task)+1:task.step;
    const heading = `## ${number}. ${task.title}\n\n**Starter case** · ${f.label}\n\n${taskPrediction}\n\n`;
    const action = nativeText(task.instruction ?? lesson.exercise[task.step - 1]) +
      (slug === "coalescing" && task.kind === "run"
        ? (task.after.includes("column") ? " Before rerunning the edit, predict what the additional slice prints." : " Calculate the sectors on paper; the printed matrix checks the transpose values, not sectors.")
        : "");
    if (task.kind === "reason") {
      cells.push(markdown(heading + '**Source reasoning.** ' + action + '\n\n' + nativeText(task.evidence) +
        '\n\nInspect this starting source. Work out the answer on paper.\n\n```python\n' + start.trimEnd() + '\n```'));
    } else {
      if (!task.before.length) covered.add(f.id);
      cells.push(markdown(heading + prior + ' ' + action + '\n\n**Evidence to examine.** ' + nativeText(task.evidence)),
        program(f.id,task.id,start));
    }
  }
  for (const f of lesson.cases.filter(c => !covered.has(c.id))) {
    cells.push(markdown(`## Starter case · ${f.label}\n\n${predict(f)}\n\nRun this complete starter for an independent case comparison.`),
      program(f.id,"starter",catalog.cases[f.id].starter));
  }
  const extensions = {
    "vector-add":"Try a new fault: duplicate the starter cell, change kernel[2, 2] to kernel[1, 1], predict the missing positions, run and compare the output with the independent input sums. Change only the launch back to kernel[2, 2] and rerun. Optional: duplicate the “Launch too few threads” cell after applying kernel[1, 2]. Before b = cuda.to_device(b_host), insert b_host[-1] = -a_host[-1] so the last sum should be zero. Run with the original zero initialization, then replace np.zeros(3, dtype=np.float32) with np.full(3, -1, dtype=np.float32). Compare out[2]. Finally change the launch to kernel[2, 2] and rerun. Which run actually writes the last sum? These custom edits are not an authored numerical objective; compare their printed arrays. On a supported NVIDIA GPU, CUDA-GDB can inspect logical thread coordinates and Nsight Compute can report launch dimensions. The browser’s source model does not measure physical placement or GPU performance.",
    "first-value":"",
    scan:"Duplicate the flags program. Immediately before return result in main(), add print(result[[0, 2, 3, 6]] - 1). Explain why the four printed positions are 0, 1, 2 and 3.",
    precision:"In a separate Python cell, run import numpy as np and print(np.float64(16777216) + 1 - 16777216). Compare the value with the first output of the original float32 grouping.",
  };
  const extension = extensions[slug] ?? lesson.native;
  const materials = extension.includes("Appendix A") ? "\n\nThe optional Appendix A investigation uses the [native investigation files](https://snowch.github.io/cuda-python-lab/gpu/cuda-python-investigations.zip) and the tools named in their instructions." : "";
  const foundationTakeaway = slug === "grid-stride" ? "A grid stride equals the total launched thread count. Starting at each global index and advancing by that stride covers every valid element once."
    : slug === "vector-add" ? "Each thread uses its global index to find its element; too few threads leave elements unwritten, and extra threads must skip invalid indices."
    : slug === "first-value" ? "The kernel updates the device array; copying back creates a separate CPU result." : null;
  cells.push(markdown(`## ${foundationTakeaway ? "Key takeaway" : "Explain the authored examples"}\n\n${foundationTakeaway ?? lesson.explain}${extension ? `\n\n### Optional native investigation\n\n${extension}${materials}` : ""}`));
  return {nbformat:4, nbformat_minor:5, metadata:{kernelspec:{display_name:"Python 3",language:"python",name:"python3"},
    language_info:{name:"python"},accelerator:"GPU"},cells:cells.map((cell,i) => ({...cell,id:slug+"-"+(i+1)}))};
}
