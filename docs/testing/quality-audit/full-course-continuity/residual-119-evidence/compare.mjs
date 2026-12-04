import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const base='/workspace/cuda-python-lab',cand='/workspace/impl-quality';
const load=(r,f)=>import(pathToFileURL(r+'/'+f).href);
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const outcomes={};
for(const kind of ['advanced','inference']){
 const [baseModule,canModule,oldAdapter,newAdapter]=await Promise.all([
  load(base,'src/'+kind+'-model.mjs'),load(cand,'src/'+kind+'-model.mjs'),
  load(base,'src/mastery-'+kind+'.mjs'),load(cand,'src/mastery-'+kind+'.mjs')
 ]);
 const upper=kind[0].toUpperCase()+kind.slice(1),catalog='build'+upper+'Catalog',admit='admit'+upper,compare='compare'+upper;
 assert.deepEqual(baseModule.routes,canModule.routes);
 assert.deepEqual(Object.keys(baseModule.chapters),Object.keys(canModule.chapters));
 let scenarios=0,gates=0,stepRows=0;
 for(const [lab,old] of Object.entries(baseModule.chapters)){
   const n=canModule.chapters[lab];
   assert.deepEqual(old.prerequisite,n.prerequisite);
   assert.equal(old.title,n.title);
   assert.equal(old.scenarios.length,n.scenarios.length);
   for(let i=0;i<old.scenarios.length;i++){
     const s=old.scenarios[i],t=n.scenarios[i];scenarios++;
     assert.equal(s.label,t.label);
     const or=s.rows(),nr=t.rows();stepRows+=or.length;
     // The only intentional trace label change is inference accounting's unambiguous processed positions.
     const norm=rows=>rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[lab==='inference'&&k==='New tokens'?'Token positions processed':k,v])));
     assert.deepEqual(norm(or),nr,kind+'/'+lab+'/'+s.label);
     assert.equal(Boolean(s.check),Boolean(t.check));
     if(s.check){gates++;assert.equal(String(s.check),String(t.check)); assert.equal(s.check('wrong'),false);assert.equal(t.check('wrong'),false);}
     assert.equal(s.scalarFixture,t.scalarFixture);
   }
 }
 assert.deepEqual(baseModule.cases,canModule.cases);
 const oldCat=oldAdapter[catalog](),newCat=newAdapter[catalog]();
 assert.deepEqual(Object.keys(oldCat),Object.keys(newCat));
 let executable=0,calculated=0,admissionCases=0;
 for(const [slug,old] of Object.entries(oldCat)){
  const n=newCat[slug];
  const comparable=x=>Object.fromEntries(Object.entries(x).filter(([key])=>key!=='intro'));
  assert.deepEqual(comparable(n),comparable(old),slug);
  if(old.conceptual){calculated++;for(const f of old.cases)assert.deepEqual(oldAdapter[admit](slug,f,'pass'),newAdapter[admit](slug,f,'pass'));}
  else{
    executable++;
    for(const f of old.cases){
      const nF=n.cases.find(x=>x.id===f.id);
      const rawFixture=baseModule.cases.find(x=>x.lab===f.lab&&x.id===f.id);
      const sources=kind==='advanced'?[baseModule.program({...rawFixture,wrong:false}),baseModule.program({...rawFixture,wrong:true}),baseModule.blankProgram(rawFixture)]:
         [baseModule.executionSource({...rawFixture,wrong:false,blank:false}),baseModule.executionSource({...rawFixture,wrong:true,blank:false}),baseModule.executionSource({...rawFixture,blank:true})];
      for(const source of [...sources,'invalid program']){admissionCases++;assert.deepEqual(oldAdapter[admit](slug,f,source),newAdapter[admit](slug,nF,source),slug+' '+f.id);}
      const x=f.oracle;
      assert.equal(oldAdapter[compare](x,x),newAdapter[compare](x,x));
    }
  }
 }
 outcomes[kind]={scenarios,stepRows,gates,executable,calculated,admissionCases,casesSha:sha(baseModule.cases)};
}
console.log(JSON.stringify(outcomes,null,2));console.log('All 8 catalogs and all fixture/case/oracle/source/admission contracts equal except explicitly intended scenario row label and introduction text.');
