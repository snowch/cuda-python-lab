import test from 'node:test';
import assert from 'node:assert/strict';
import {createPeerTransport,transportProfiles,bindPeerReport} from '../src/peer-transport.mjs';
function device(...data){
 const buffers=data.map(d=>Uint8Array.from(d));
 return {byteLength:id=>buffers[id].length,read:id=>buffers[id].slice(),upload(id,bytes){buffers[id].set(bytes);}};
}
test('directed links, enablement, independent data, bounds and sequential model time',()=>{
 const a=device([1,2,3,4],[]),b=device([0,0,0,0],[]);
 const model=createPeerTransport([a,b],{links:{'0:1':{latencyUs:2,bandwidthGBps:10}}});
 assert.equal(model.canAccess(1,0),true);assert.equal(model.canAccess(0,1),false);
 assert.throws(()=>model.enable(0,1),/unavailable/);
 assert.throws(()=>model.copy(1,0,0,0,4),/Enable peer/);
 model.enable(1,0);
 assert.throws(()=>model.enable(1,0),/already enabled/);
 assert.throws(()=>model.copy(1,0,0,0,3),/sizes/);
 model.copy(1,0,0,0,4);
 model.copy(1,1,0,1,0);
 b.upload(0,[9,8,7,6]);
 assert.deepEqual([...a.read(0)],[1,2,3,4]);
 model.copy(1,0,0,0,4);
 assert.deepEqual([...b.read(0)],[1,2,3,4]);
 assert.deepEqual(model.report(),{links:[{from:0,to:1,transfers:2,bytes:8,latencyUs:2,bandwidthGBps:10,modeledUs:4.0008}],totalUs:4.0008});
 assert.throws(()=>model.copy(0,0,1,0,4),/Enable peer/);
});
test('profiles, same-device transfers unmodeled, and run-bound evidence',()=>{
 const a=device([1,2],[0,0]),b=device([0,0]);
 const p=createPeerTransport([a,b],transportProfiles.nvlink);
 p.copy(0,1,0,0,2);assert.deepEqual([...a.read(1)],[1,2]);assert.equal(p.report().totalUs,0);
 p.enable(0,1);p.copy(0,0,1,0,2);
 const transportReport={profile:'nvlink',...p.report()},reply={runId:'a',transportReport};
 assert.equal(bindPeerReport(reply,'a','nvlink').totalUs,1.00004);
 assert.equal(bindPeerReport(reply,'b','nvlink'),null);
 assert.equal(bindPeerReport(reply,'a','pcie'),null);
 assert.equal(bindPeerReport({...reply,error:'failure'},'a','nvlink'),null);
 assert.equal(bindPeerReport({...reply,transportReport:{...transportReport,totalUs:0}},'a','nvlink'),null);
 assert.equal(createPeerTransport([a,b],transportProfiles.disconnected).canAccess(1,0),false);
});
