// Declared teaching profiles, NOT measured properties of any GPU generation.
// Each ordered pair is a separate directed link. Calls are synchronous, so
// their modeled durations add; no overlap, routing through switches or DMA timing.
const link=(latencyUs,bandwidthGBps)=>Object.freeze({latencyUs,bandwidthGBps});
const profile=(label,route)=>Object.freeze({label,links:Object.freeze({'0:1':route,'1:0':route})});
export const transportProfiles=Object.freeze({
  nvlink:profile('NVLink model',link(1,50)),
  pcie:profile('PCIe peer model',link(3,16)),
  disconnected:profile('No peer connection',null),
});
export const defaultTransport='nvlink';
const key=(from,to)=>from+':'+to;
export function createPeerTransport(devices, config=transportProfiles[defaultTransport]) {
  if(devices.length!==2)throw Error('Peer transport requires two devices.');
  const routes=new Map(),enabled=new Set(),totals=new Map();
  for(const [name,route] of Object.entries(config.links)){
    if(!['0:1','1:0'].includes(name)||route!==null&&(!Number.isFinite(route.latencyUs)||route.latencyUs<0||!Number.isFinite(route.bandwidthGBps)||route.bandwidthGBps<=0))throw Error('Invalid directed peer link.');
    if(route)routes.set(name,{...route});
  }
  const valid=rank=>Number.isInteger(rank)&&rank>=0&&rank<devices.length;
  function canAccess(to,from){return valid(to)&&valid(from)&&routes.has(key(from,to));}
  return {
    canAccess,
    enable(to,from){
      if(!canAccess(to,from))throw Error('Peer access is unavailable in this direction.');
      if(enabled.has(key(from,to)))throw Error('Peer access is already enabled.');
      enabled.add(key(from,to));
    },
    copy(to,dst,from,src,size){
      if(!valid(to)||!valid(from)||!Number.isSafeInteger(size)||size<0)throw Error('Invalid peer copy.');
      const target=devices[to],source=devices[from];
      if(target.byteLength(dst)!==size||source.byteLength(src)!==size)throw Error('The source and destination array sizes must match.');
      const name=key(from,to);
      if(to!==from&&(!canAccess(to,from)||!enabled.has(name)))throw Error('Enable peer access from the destination to the source before copying.');
      if(!size)return;
      // Read current simulator memory and upload to the separate destination.
      // Browser marshalling implements functional semantics, not real NVLink.
      target.upload(dst,source.read(src));
      if(to===from)return;
      const route=routes.get(name);
      const previous=totals.get(name)??{from,to,transfers:0,bytes:0,...route};
      previous.transfers++;previous.bytes+=size;
      totals.set(name,previous);
    },
    report(){
      const links=[...totals.values()].map(r=>({...r,modeledUs:r.transfers*r.latencyUs+r.bytes/(1000*r.bandwidthGBps)}));
      return {links,totalUs:links.reduce((sum,r)=>sum+r.modeledUs,0)};
    }
  };
}

// Bind only successful reports to the selected backend and the executed run.
export function bindPeerReport(reply, runId, selected){
  const report=reply.transportReport, config=Object.hasOwn(transportProfiles,selected)?transportProfiles[selected]:null;
  if(!config||!runId||reply.error||reply.cancelled||reply.runId!==runId||report?.profile!==selected||!Array.isArray(report.links)||report.links.length>2)return null;
  const seen=new Set(),links=[];
  for(const r of report.links){
    const name=key(r.from,r.to),route=config.links[name];
    if(!route||seen.has(name)||!Number.isSafeInteger(r.transfers)||r.transfers<=0||!Number.isSafeInteger(r.bytes)||r.bytes<=0||r.latencyUs!==route.latencyUs||r.bandwidthGBps!==route.bandwidthGBps)return null;
    seen.add(name);
    const modeledUs=r.transfers*route.latencyUs+r.bytes/(1000*route.bandwidthGBps);
    if(modeledUs!==r.modeledUs)return null;
    links.push({from:r.from,to:r.to,transfers:r.transfers,bytes:r.bytes,...route,modeledUs});
  }
  const totalUs=links.reduce((sum,r)=>sum+r.modeledUs,0);
  return totalUs===report.totalUs?{runId,profile:selected,links,totalUs}:null;
}
