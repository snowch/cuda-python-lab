// Hypothetical machine only. No connection to the kernel's resource usage.
export const machine=Object.freeze({sms:2,lanes:32,threads:128,warps:4,slots:4,sharedBytes:1024});
export function budget({width,sharedBytes,blocks}) {
  if(!Number.isSafeInteger(width)||width<1||width>1024||
     !Number.isSafeInteger(sharedBytes)||sharedBytes<0||sharedBytes>65536||
     !Number.isSafeInteger(blocks)||blocks<1||blocks>160) throw Error("Invalid model input");
  const warpsPerBlock=Math.ceil(width/machine.lanes);
  const bounds={threads:Math.floor(machine.threads/width),warps:Math.floor(machine.warps/warpsPerBlock),slots:machine.slots,shared:sharedBytes===0?null:Math.floor(machine.sharedBytes/sharedBytes)};
  const residentBlocks=Math.min(...Object.values(bounds).filter(v=>v!==null));
  const limiting=Object.keys(bounds).filter(k=>bounds[k]===residentBlocks);
  const residentWarps=residentBlocks*warpsPerBlock;
  const capacity=machine.sms*residentBlocks;
  return {warpsPerBlock,bounds,limiting,residentBlocks,residentWarps,residentWarpFraction:residentWarps/machine.warps,capacity,finiteGridUpperBound:Math.min(blocks,capacity),minimumToyGroups:capacity===0?null:Math.ceil(blocks/capacity)};
}
