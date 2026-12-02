// Production pilot consumes only the two accepted staged chapters.
import {readFile} from 'node:fs/promises';
import {cases, program, expected} from '../docs/curriculum-expansion/m3-batch-1/cases.mjs';

const details={
  rectangular:{
    title:'Own a rectangular output cell',
    summary:'Choose a launch, guard both axes, then write an independent kernel for a different rectangle.',
    intro:['The global x coordinate identifies a column and y identifies a row. A ceiling launch rounds each block count up to cover the entire matrix. Threads outside either axis must skip the array access.'],
    prerequisites:['vector-add','grid-stride','coalescing'],
    labels:{worked:'Worked · 3 rows × 5 columns','floor-grid':'Guided · floor division','held-out-tall':'Independent · 5 rows × 2 columns','held-out-thin':'Independent · 1 row × 3 columns'},
    explain:'The row-major array uses row, column indexing. Coverage depends on both launch dimensions; the final block may contain extra threads.',
    sourceTarget:'def kernel(',
  },
  adversarial:{
    title:'Design a test that exposes a missing write',
    summary:'Compare values, launch coverage and a separate atomic visit-count experiment.',
    intro:['A zero-initialized output can hide missing writes when the correct value is zero. A sentinel is a value outside the expected result range. Atomic addition makes each counter increment indivisible, so repeated visits can be counted.'],
    prerequisites:['vector-add','grid-stride','histogram'],
    labels:{worked:'Worked · five signed values','masked-missing-writes':'Guided · masked missing writes','sentinel-reveals':'Guided · sentinel reveals the gap','duplicate-visits':'Guided · repeated atomic visits','held-out':'Independent · seven signed values'},
    explain:'The diagnostic kernel is a separate launch. Matching its counts does not establish the output kernel’s visits or race freedom. A correct result is evidence for this tested case.',
    sourceTarget:'def double(',
  },
};
function blank(source){
  // Preserve accepted imports, signatures, input and host, replacing every body.
  return source.replace(/(^def (?:kernel|double|count_visits)\([^\n]+\):\n)[\s\S]*?(?=\n\n(?:@cuda\.jit|def main\(\):))/gm,'$1    pass');
}
export async function buildMasteryCatalog(){
  const result={};
  for(const [lab,info] of Object.entries(details)){
    const base=await readFile(new URL('../docs/curriculum-expansion/m3-batch-1/'+lab+'.py',import.meta.url),'utf8');
    const slug='mastery-'+lab;
    const fixtures=cases.filter(f=>f.lab===lab).map(f=>{
      const canonical=program(base,{...f,edits:[]});
      const challenge=f.id.startsWith('held-out');
      const guided=f.edits?program(base,f):null;
      const {oracle,observed}=expected(f);
      return {id:f.id,label:info.labels[f.id],input:f.input,challenge,program:challenge?blank(canonical):canonical,
        guided,oracle,observed};
    });
    result[slug]={title:info.title,summary:info.summary,intro:info.intro,prerequisites:info.prerequisites,
      explain:info.explain,sourceTarget:info.sourceTarget,native:'Optional native export requires an independently supported NVIDIA environment. Browser practice uses GPGPU-Sim.',
      exercise:[],predict:'Predict the complete output before running.',cases:fixtures};
  }
  return result;
}
