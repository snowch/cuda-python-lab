// Independent fixture references: literal signed cases, brute-force nearest grid,
// enumerate causal pairs, expert-first accumulation and integer-scaled dot products.
export function runChecks(Q,I,M,C,A){
 const records=[];const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function check(name,actual,expected){const pass=same(actual,expected);records.push({name,actual,expected,pass});if(!pass)throw Error(name+" "+JSON.stringify({actual,expected}));}
 function rejects(name,fn){let threw=false;try{fn();}catch(e){threw=e instanceof RangeError;}check(name,threw,true);}
 const nearest=(x,s)=>{let best=0,d=Infinity;for(let q=-127;q<=127;q++){const e=Math.abs(x-q*s);if(e<d||(e===d&&q%2===0)){best=q;d=e;}}return best;};
 const q=Q.quantise(Q.worked,[.25]);
 check("signed clipping and ties",q.rows[0].map(x=>x.q),[-127,-2,2,4,127]);
 check("signed reconstruction",q.rows[0].map(x=>x.reconstructed),[-31.75,-.5,.5,1,31.75]);
 check("signed errors",q.rows[0].map(x=>x.error),[8.25,0,.125,0,-8.25]);
 check("quant bytes",q.bytes,9);
 for(const s of [.0625,.125,.25,.5,1,2]){const values=[-64,-.625,-.375,-.125,0,.125,.375,64];check("nearest grid "+s,Q.quantise([values],[s]).rows[0].map(v=>v.q),values.map(v=>nearest(v,s)));}
 check("per channel storage",Q.quantise(Q.outlier,[.125,.5]).bytes,14);
 check("zero only",Q.zeroOnlyScale([0,0]),1);rejects("zero scale",()=>Q.quantise([[0]],[0]));
 function inferenceOracle(f){let pairs=0;for(let b=0;b<f.B;b++)for(let h=0;h<f.Hq;h++)for(let t=f.mode==="decode"?f.T-1:0;t<f.T;t++)for(let j=0;j<=t;j++)pairs++;
 let kv=0;for(let b=0;b<f.B;b++)for(let t=0;t<f.T;t++)for(let h=0;h<f.Hkv;h++)for(let d=0;d<f.D;d++)kv+=f.e*2;
 const write=f.mode==="decode"?kv/f.T:kv;const weights=f.P*f.w;
 return [pairs,kv,write,weights+kv,weights+kv<=f.budget,pairs*4*f.D+2*f.P*f.B*(f.mode==="decode"?1:f.T),weights+write+pairs*2*f.D*f.e];}
 for(const f of [I.base,{...I.base,T:5,mode:"decode"},{...I.base,T:1},{...I.base,T:1,mode:"decode"},{...I.base,B:2,T:3,Hkv:1,budget:112,mode:"decode"},{...I.base,B:2,T:3,Hkv:1,budget:111,mode:"decode"}]){const a=I.account(f);check("inference "+JSON.stringify(f),[a.pairs,a.kv,a.write,a.capacity,a.fits,a.flops,a.bytes],inferenceOracle(f));}
 rejects("invalid head grouping",()=>I.account({...I.base,Hkv:3}));
 function moeOracle(f){const picks=f.scores.map(scores=>{const selected=[];while(selected.length<f.k){let best=-1;for(let e=0;e<scores.length;e++)if(!selected.includes(e)&&(best===-1||scores[e]>scores[best]))best=e;selected.push(best);}return selected;});
 const req=[],acc=[],out=f.x.map(()=>0);for(let e=0;e<f.m.length;e++){const tokens=picks.flatMap((p,t)=>p.includes(e)?[t]:[]);req.push(tokens.length);const accepted=tokens.slice(0,f.C);acc.push(accepted.length);for(const t of accepted){const den=picks[t].reduce((s,h)=>s+f.scores[t][h],0);out[t]+=f.x[t]*f.m[e]*f.scores[t][e]/den;}}return {req,acc,out};}
 for(const f of [M.base,{...M.base,k:2},{...M.base,k:2,C:0},M.held]){const a=M.dispatch(f),o=moeOracle(f);check("MoE "+JSON.stringify(f),[a.requested,a.accepted,a.out.map(x=>Math.round(x*1e12)),a.total,a.dropped],[o.req,o.acc,o.out.map(x=>Math.round(x*1e12)),o.acc.reduce((s,x)=>s+x,0),f.x.length*f.k-o.acc.reduce((s,x)=>s+x,0)]);}
 check("tie / empty / overflow held",M.dispatch(M.held).out,[3,0,0]);
 function capOracle(f){const r=f.inputs.map(a=>a.map((x,i)=>x*16*(f.weights[i]*16)).reduce((s,x)=>s+x,0)/256);const results=[null,.125,.5].map(s=>{const w=f.weights.map(x=>s===null?x:nearest(x,s)*s),outputs=f.inputs.map(a=>a.map((x,i)=>x*16*(w[i]*16)).reduce((t,x)=>t+x,0)/256),err=Math.max(...outputs.map((v,i)=>Math.abs(v-r[i]))),storage=(s===null?4*f.weights.length:f.weights.length+4)+4*f.inputs.flat().length+4*f.inputs.length+16;return [outputs,err,storage,err<=f.error&&storage<=f.budget];});return [r,results];}
 for(const f of [C.held,{...C.held,budget:59},{...C.held,error:.124},{...C.held,budget:72,error:0},{...C.held,weights:[.125,.375,2,-1],error:.0625},{...C.held,weights:[.125,.375,2,-1],error:.125}]){const a=C.evaluate(f);check("capstone "+JSON.stringify(f),[a.reference,a.results.map(x=>[x.outputs,x.maxError,x.storage,x.feasible])],capOracle(f));}
 check("capstone held exact decision",C.evaluate(C.held).results.map(x=>x.feasible),[false,false,true]);
 const multi={...C.held,weights:[.25,.5,1,-1],budget:72,error:.25},m=C.evaluate(multi);check("capstone multiple valid choices",[m.reference,m.results.map(x=>[x.outputs,x.maxError,x.storage,x.feasible])],capOracle(multi));const gate=C.scenarios.find(s=>s.label==="Independent: multiple valid choices");for(const a of ["fp32,72,0","fine,64,0","coarse,64,0.25"])check("multiple-choice rubric "+a,gate.check(a),true);check("rubric rejects false evidence",gate.check("coarse,64,0"),false);
 for(const [lab,c] of Object.entries(A.chapters)){for(const s of c.scenarios){check(lab+" "+s.label+" nonempty trace",s.rows().length>0,true);if(s.check)check(lab+" rejects wrong",s.check("wrong"),false);}}
 const answers={quantisation:["-2,2,127,0,8","-0.5,0.5,31.75,0"],inference:["48,16,112,yes"],moe:["1,4,3,0,0","0,0,1,2"],capstone:["coarse,0.125,capacity","fine,64,0","none,64"]};
 for(const [lab,c] of Object.entries(A.chapters))c.scenarios.filter(s=>s.check).forEach((s,i)=>check(lab+" accepts independent "+i,s.check(answers[lab][i]),true));
 for(const f of A.browserCases){const src=A.executionSource(f),e=A.executionExpected(f);const ref=f.lab==="quantisation"?f.q.map(x=>x*f.scale):(()=>{const a=Array(f.n).fill(0);for(let j=0;j<f.ids.length;j++)a[f.ids[j]]+=f.values[j]*f.weights[j];return a;})();check("fixture "+f.lab+"/"+f.id+" oracle",e.oracle.out,ref);check("fixture "+f.lab+"/"+f.id+" negative classification",same(e.oracle,e.observed),!(f.wrong||f.blank));const fixed=f.blank?{...f,id:"held-out"}:f;check("fixture admission "+f.id,!!A.admit(fixed,src).oracle,true);check("modified host rejected "+f.id,!!A.admit(fixed,src+"# altered").error,true);}
 const mw=M.scalarRows(M.fixtures[0]),mn=M.scalarRows(M.fixtures[1]),mh=M.scalarRows(M.fixtures[2]);
 check("scalar MoE worked running totals",mw.slice(0,-1).map(r=>r["Running totals (ID order)"]),["1, 0, 0","1, 0, 3","3, 0, 3","3, 2, 3"]);
 check("scalar MoE worked reference",mw.at(-1)["Reference output"],"3, 2, 3");
 check("scalar MoE negative weighted reference",mn.at(-1)["Reference output"],"1, 1.5, 6");
 check("scalar MoE negative omitted weights",mn.at(-1)["Without weights output"],"2, 6, 12");
 check("scalar MoE held-out weighted",mh.at(-1)["Reference output"],"0, 0, 1, 2");
 check("scalar quantisation negative reference",Q.scalarRows(Q.fixtures[1]).at(-1)["Reference output"],"-1.5, 0, 1.5");
 check("scalar quantisation omitted scale",Q.scalarRows(Q.fixtures[1]).at(-1)["Without scale output"],"-3, 0, 3");
 check("scalar quantisation held-out reference",Q.scalarRows(Q.fixtures[2]).at(-1)["Reference output"],"-0.5, 0.5, 31.75, 0");
 for(const lab of ["quantisation","moe"]){const sc=A.chapters[lab].scenarios.filter(s=>s.scalarFixture);check(lab+" exact scalar scenario IDs",sc.map(s=>s.scalarFixture),["worked","safe-negative","held-out"]);for(const s of sc){const f=A.cases.find(f=>f.lab===lab&&f.id===s.scalarFixture),reference=A.executionExpected(f).oracle.out.join(", ");check(lab+" "+f.id+" calculated final output matches source reference",lab==="quantisation"&&f.id==="worked"?s.rows().slice(0,-1).map(r=>r.reconstructed).join(", "):s.rows().at(-1)["Reference output"],reference);}}
 return records;
}
