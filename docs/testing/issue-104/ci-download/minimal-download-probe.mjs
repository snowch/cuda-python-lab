import {createServer} from 'node:http';
import {launchChromium} from '../../../../tests/browser-support.mjs';
const server=createServer((req,res)=>res.writeHead(200,{'Content-Type':'text/html'}).end(`<!doctype html><title>Download diagnostic</title><button id=save>Download</button><a id=direct download="fixture.txt">Direct download</a><script>
const blob=new Blob(["diagnostic"],{type:"text/plain"});
direct.href=URL.createObjectURL(blob);
save.onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="fixture.txt";document.body.append(a);a.click();a.remove();};
window.probe=[];document.addEventListener("click",e=>probe.push({id:e.target.id,tag:e.target.tagName,trusted:e.isTrusted,active:navigator.userActivation.isActive}),true);
</script>`));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port,cleanup=[];
const browser=await launchChromium({after:f=>cleanup.unshift(f),diagnostic:console.log});
try{
 for(const id of ['save','direct']){
  const p=await browser.newPage();
  await p.goto(url);
  let complete=0;
  for(let i=1;i<=12;i++){
   const [d]=await Promise.allSettled([p.waitForEvent('download',{timeout:4000}),p.locator('#'+id).click()]);
   const clicks=await p.evaluate(()=>probe.slice(-2));
   if(d.status==='fulfilled'){await d.value.path();complete++;console.log(JSON.stringify({id,i,download:true,clicks}));}
   else{console.log(JSON.stringify({id,i,download:false,clicks,error:d.reason.message.split('\n')[0]}));break;}
  }
  console.log(JSON.stringify({id,complete}));
  await p.close();
 }
}finally{for(const f of cleanup)await f();server.close();}
