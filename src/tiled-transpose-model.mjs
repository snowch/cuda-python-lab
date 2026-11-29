export const TILE = 8;

export function tileThreads(rows, cols, values, blockX, blockY) {
  return Array.from({length:TILE*TILE},(_,thread)=>{
    const x=thread%TILE,y=Math.floor(thread/TILE);
    const row=blockY*TILE+y,col=blockX*TILE+x;
    const outRow=blockX*TILE+y,outCol=blockY*TILE+x;
    return {
      x,y,thread, row,col,outRow,outCol,
      loader:x*TILE+y,
      load:row<rows&&col<cols,
      store:outRow<cols&&outCol<rows,
      value:row<rows&&col<cols?values[row*cols+col]:null,
    };
  });
}

export function groupBanks(words) {
  const banks=Array.from({length:32},()=>({words:new Set(),lanes:[]}));
  const lanes=words.map((word,lane)=>{
    const bank=word===null?null:word%32;
    if(bank!==null){
      banks[bank].words.add(word);
      banks[bank].lanes.push(lane);
    }
    return {word,bank};
  });
  const groups=banks.map(({words,lanes})=>({words:[...words].sort((a,b)=>a-b),lanes}));
  return {lanes,banks:groups,used:groups.filter(group=>group.words.length).length,
    max:Math.max(...groups.map(group=>group.words.length))};
}

export function tileBanks(threads, warp, phase, pitch) {
  const words=threads.slice(32*warp,32*(warp+1)).map(({x,y,load,store})=>
    phase==='load'?(load?y*pitch+x:null):(store?x*pitch+y:null));
  return groupBanks(words);
}

export function wideReadBanks(pitch) {
  return groupBanks(Array.from({length:32},(_,x)=>x*pitch));
}
