export function runChecks(chapters){
 const records=[];const check=(name,observed,expected)=>{const eq=(a,b)=>typeof a==="number"&&typeof b==="number"?Math.abs(a-b)<=1e-12:JSON.stringify(a)===JSON.stringify(b);if(!eq(observed,expected))throw Error(name+": "+JSON.stringify({observed,expected}));records.push({name,observed,expected,pass:true});};
 const reject=(name,fn)=>{let type="accepted";try{fn()}catch(e){type=e.name}check(name,type,"RangeError");};
 const {memory,power,inference,capstone}=chapters;
 const m=[[128,160,288,128,192,true],[128,160,288,128,192,false],[128,32,160,0,192,true],[96,24,120,0,144,true]];
 memory.fixtures.forEach((f,i)=>{const x=memory.account(f);Object.keys(x).forEach((k,j)=>check("memory/"+i+"/"+k,x[k],m[i][j]));});
 for(const [k,v] of [["n",-1],["n",Infinity],["n",0],["s",NaN],["mode","invalid"],["host",-1]])reject("memory invalid "+k+String(v),()=>memory.account({...memory.fixtures[0],[k]:v}));
 reject("unsupported discrete mapped",()=>memory.account({...memory.fixtures[0],mode:"mapped"}));
 check("one byte below shared capacity",memory.account({...memory.fixtures[3],host:119}).fits,false);
 check("separate capacity not pooled",memory.account({...memory.fixtures[0],host:1000,gpu:159}).fits,false);
 const p=[[24,4,3,2],[26,4,2,3.25],[9,3,0,null],[29,4,2.5,2.9]];
 power.fixtures.forEach((f,i)=>{const x=power.measure(f.samples,f.items);Object.keys(x).forEach((k,j)=>check("power/"+i+"/"+k,x[k],p[i][j]));});
 for(const s of [[[0,1],[0,2]],[[1,1],[0,2]],[[0,1],[2,null]],[[0,1],[2,Infinity]],[[0,1],[2,-1]],[[0,1]],[[0,1],null]])reject("invalid sample "+JSON.stringify(s),()=>power.measure(s,1));
 reject("invalid work",()=>power.measure([[0,1],[2,1]],-1));
 const q=[[224,.6,0,false,true,false],[132,.5,.1,true,true,true],[132,.5,.1,true,false,false],[96,.5,.1,true,true,true]];
 inference.fixtures.forEach((f,i)=>{const x=inference.budget(f);Object.keys(x).forEach((k,j)=>check("inference/"+i+"/"+k,x[k],q[i][j]));});
 for(const [k,v] of [["scale",0],["scale",Infinity],["a",-1],["w",2],["tol",NaN],["p",0]])reject("inference invalid "+k,()=>inference.budget({...inference.fixtures[0],[k]:v}));
 check("one byte below edge boundary",inference.budget({...inference.fixtures[3],limit:95}).feasible,false);
 check("error just below boundary",inference.budget({...inference.fixtures[3],tol:.099}).feasible,false);
 const c=[[[.072,0,["capacity"]],[.12,.1,[]],[.088,.1,["latency"]]],[[.08,.1,["error"]],[.072,0,["latency"]],[.05,0,["capacity"]]],[[.08,.1,[]],[.096,0,["energy"]],[.032,0,["capacity"]]]];
 capstone.fixtures.forEach((f,i)=>f.options.forEach((o,j)=>{const x=capstone.assess(o,f.limits),e=c[i][j];check("capstone/"+i+"/"+j+"/J",x.j,e[0]);check("capstone/"+i+"/"+j+"/error",x.error,e[1]);check("capstone/"+i+"/"+j+"/failures",x.failures,e[2]);check("capstone/"+i+"/"+j+"/feasible",x.feasible,e[2].length===0);}));
 for(const [k,v] of [["ms",0],["bytes",-1],["watts",Infinity],["output",NaN]])reject("capstone invalid "+k,()=>capstone.assess({...capstone.fixtures[0].options[0],[k]:v},capstone.fixtures[0].limits));
 const answers={memory:["120,0,144,yes"],power:["29,2.5,2.9"],inference:["96,.1,yes"],capstone:["none,a,error","a,b,energy"]};
 for(const [name,ch] of Object.entries(chapters)){let i=0;for(const s of ch.scenarios){check(name+"/"+s.label+"/has steps",s.rows().length>=2,true);if(s.check){check(name+"/"+s.label+"/correct",s.check(answers[name][i++]),true);check(name+"/"+s.label+"/wrong",s.check("wrong"),false);check(name+"/"+s.label+"/blank",s.check("  "),false);}}}
 check("infeasible alternate counterexample",capstone.scenarios[1].check("none,b,latency"),true);check("invalid counterexample reason",capstone.scenarios[1].check("none,b,capacity"),false);
 const numericCases={"memory":{"valid":["120.0,0.00,144.000,YES","1.2e2,0e-3,1.44e2,yes"," +120 , -0 , 144. , Yes "],"invalid":["120.00000000000000001,0,144,yes","120,1e-308,144,yes","120,0,144,no","119,0,144,yes","120,,144,yes","120,0,144,yes,0","0x78,0,144,yes","120,NaN,144,yes","120,Infinity,144,yes","120,0,144,true","120,0,144,","120,0,144e999,yes","120,0,144,yes                                                                                                                                                                                                                                                                "]},"power":{"valid":["29.0,2.50,2.90","2.9e1,25e-1,29e-1","29,2.5000000000005,2.9"," +29., 2.5E0, 2.900 "],"invalid":["29,2.50000000001,2.9","29,2.5,2.8","29,,2.9","29,2.5,2.9,0","29,NaN,2.9","29,Infinity,2.9","29,0x2,2.9","29,2.5e,2.9","29,2.5,2.9junk","29,-2.5,2.9","29,2.5,2.9e999","29,2.5,2.900000000000000000000000000000000000000000000000000000000000000000"]},"inference":{"valid":["96,1e-1,yes","96.00,0.100,YES","9.6e1,.1000000000005,Yes"],"invalid":["95,0.1,yes","96.00000000000000001,.1,yes","96,.10000000001,yes","96,.1,no","96,,yes","96,.1,yes,extra","96,NaN,yes","96,Infinity,yes","96,0x1,yes","96,.1,1","96,1e-999,yes"]}};
 for(const [name,variants] of Object.entries(numericCases)){const s=chapters[name].scenarios.find(s=>s.check);for(const [group,inputs] of Object.entries(variants))inputs.forEach((input,i)=>check(name+"/numeric/"+group+"/"+i,s.check(input),group==="valid"));}
 return records;
}
