import "./code-runner-host.mjs";
import {windowTrace} from "./execution-trace.mjs";
import {bindPeerReport, transportProfiles} from "./peer-transport.mjs";
import {bindLaunchReport} from "./launch-observation.mjs";
let runSequence=0;
const newRunId=()=>globalThis.crypto?.randomUUID?.()??`${Date.now()}-${++runSequence}-${Math.random()}`;
const manager = window.cudaPythonCodeRunner;

// Lesson views own their saved results, while the reading window owns the worker.
export function attachRunner(root, { getSource, getCase, filename, getResult=()=>null, saveResult=()=>{}, onDisplay=()=>{}, captureTrace=false, validate=()=>null, mode="cuda", getTransport=()=>undefined }) {
  const run=root.querySelector('#run'), stop=root.querySelector('#stop');
  const output=root.querySelector('#run-output'), status=root.querySelector('#run-status');
  const ptx=root.querySelector('#ptx-output'), ptxPanel=root.querySelector('#ptx-panel'), empty=root.querySelector('#console-empty');
  const transportOutput=root.querySelector('#transport-report'),transportControl=root.querySelector('#transport-profile');
  const recovery=root.querySelector('#runtime-recovery'),reload=root.querySelector('#reload-runner-files');
  manager.configure('',{mode});
  const client={};let busy=false,result=getResult(),loadFailure,cancelled,attempt,validationFailure;
  function display() {
    const saved=getResult();result=loadFailure??saved;
    const previous=loadFailure?saved:result;
    output.textContent=previous?.output??'';output.hidden=!output.textContent;
    if(empty)empty.hidden=Boolean(result||busy||cancelled||validationFailure);
    if(ptx&&ptxPanel){ptx.textContent=previous?.ptx??'';ptxPanel.hidden=!ptx.textContent;}
    status.classList.toggle('error',Boolean(result?.error||validationFailure));
    status.textContent=validationFailure?'Program not run. '+validationFailure+(previous?.output?' Previous output belongs to an earlier run.':''):loadFailure?loadFailure.status:result ? result.source===getSource() && (!result.caseId || result.caseId===getCase()) ? result.status : 'Previous run shown. Run the edited program to update the result.' : '';
    if(transportOutput){
      const savedReport=previous?.transportReport;
      const report=savedReport&&savedReport.runId===previous?.runId?bindPeerReport({runId:previous.runId,transportReport:savedReport,error:previous.error},previous.runId,savedReport.profile):null;
      transportOutput.hidden=!report;
      const number=n=>Number(n.toFixed(3));
      const lines=report?.links.map(r=>'GPU '+r.from+' → GPU '+r.to+': '+r.bytes.toLocaleString('en-US')+' B · '+r.transfers+' '+(r.transfers===1?'copy':'copies')+'\n'+r.latencyUs+' µs startup/copy · '+r.bandwidthGBps+' GB/s'+(report.links.length>1?' · '+number(r.modeledUs)+' µs':''));
      transportOutput.textContent=report?[transportProfiles[report.profile].label+' · not measured GPU time',...(lines.length?[...lines,'Total modeled peer time: '+number(report.totalUs)+' µs']:['No nonzero peer copies. Host transfers are not timed by this model.'])].join('\n'):'';
      if(!loadFailure&&!busy&&result?.transportReport&&result.transportReport.profile!==getTransport())status.textContent=result.source===getSource()?'Previous connection result shown. Run to compare the selected connection.':'Previous result shown. Run the edited program on the selected connection.';
    }
    recovery.hidden=!loadFailure;run.classList.toggle('primary',!loadFailure);
    root.querySelector('#runtime-error').textContent=loadFailure?.output??'';
    root.querySelector('#runtime-previous-note').hidden=!loadFailure||!saved?.output;
    onDisplay();
  }
  function setBusy(value) {
    const focused=document.activeElement;
    busy=value;
    stop.hidden=!value;
    run.disabled=value;
    if(transportControl)transportControl.disabled=value;
    if (value && focused===run) stop.focus({preventScroll:true});
    if (!value && focused===stop) run.focus({preventScroll:true});
  }
  function start() {
    if(busy)return;
    const source=getSource(), caseId=getCase(), transportProfile=getTransport();
    validationFailure=validate(source);
    if(validationFailure){display();return;}
    const runId=newRunId();cancelled=null;attempt=null;loadFailure=null;recovery.hidden=true;run.classList.add('primary');setBusy(true);if(empty)empty.hidden=true;status.classList.remove('error');status.textContent='Starting…';onDisplay();
    const recorder=captureTrace?windowTrace(runId,caseId):null;
    manager.execute(client,'',{source,filename,runId,mode,...(transportProfile?{transportProfile}:{}),...(recorder?{traceOriginUs:recorder.originUs}:{})},reply=>{
      if(reply.traceEvent||reply.traceOverflow){recorder?.receive(reply);return;}
      if(reply.stage&&!reply.cancelled){status.textContent=reply.stage;return;}
      setBusy(false);
      if(reply.cancelled){cancelled={source,caseId};if(recorder)attempt={source,caseId,runId,executionTrace:recorder.finish('cancelled')};display();status.textContent=reply.stage;return;}
      const launchReport=bindLaunchReport(reply,runId);
      const observed=reply.deviceReport;
      const deviceReport=mode==='multi-cuda'&&launchReport&&Array.isArray(observed?.launches)&&observed.launches.length===2&&
        observed.launches.every(n=>Number.isSafeInteger(n)&&n>=0)&&
        observed.launches.reduce((a,b)=>a+b,0)===reply.launched&&typeof observed.independentMemory==='boolean'?
        {runId,launches:[...observed.launches],independentMemory:observed.independentMemory}:null;
      const transportReport=transportProfile?bindPeerReport(reply,runId,transportProfile):null;
      const launchCount=n=>n+(n===1?' launch':' launches');
      const executionTrace=recorder?.finish(reply.error?"failed":"completed",reply.runId===runId?reply.traceSummary:undefined);
      result={source,caseId,runId,...(executionTrace?{executionTrace}:{}),...(launchReport?{launchReport}:{}),...(deviceReport?{deviceReport}:{}),...(transportReport?{transportReport}:{}),output:[reply.stdout?.trimEnd(),reply.error].filter(Boolean).join('\n\n'),ptx:reply.ptx??'',error:Boolean(reply.error),status:reply.runtimeLoad?'Code runner files could not be loaded.':reply.error?'Execution stopped with an error.':reply.launched?'Ran in GPGPU-Sim.'+(deviceReport?' Device 0: '+launchCount(deviceReport.launches[0])+'; device 1: '+launchCount(deviceReport.launches[1])+'.'+(deviceReport.independentMemory?' Separate simulator memories.':''):''):mode==='python'?'Python finished on the CPU.':'Python finished without a CUDA launch.'};
      if(reply.runtimeLoad)loadFailure=result;else saveResult(result);display();
    });
  }
  function reset() { validationFailure=null;manager.detach(client);display(); }
  run.addEventListener('click',start);
  stop.addEventListener('click',()=>manager.detach(client));
  reload.addEventListener('click',()=>manager.reloadLesson());
  display();
  return {start,reset,refresh:display,read:()=>({busy,failure:Boolean(loadFailure||validationFailure),validationFailure,cancelled:cancelled?.source===getSource()&&cancelled?.caseId===getCase(),result,attempt}),dispose:()=>manager.detach(client)};
}
