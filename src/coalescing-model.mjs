// Source-level address model, not a simulator counter. All modeled accesses
// are naturally aligned four-byte words, so each word belongs to one sector.
export function address(row, col, pitch, base = 0) {
  const word = row * pitch + col;
  const byte = word * 4;
  return {word, byte, sector: Math.floor((base + byte) / 32)};
}

export function sectors(accesses) {
  return [...new Set(accesses.map(a => a.sector))].sort((a,b)=>a-b);
}

export function laneAccesses(count, stride, base) {
  return Array.from({length:count}, (_,lane)=>({lane,...address(0,lane*stride,1,base)}));
}

export function transposeWarp({rows,cols,width,height,blockX,blockY,warp=0}) {
  return Array.from({length:32}, (_,lane)=>{
    const linear = warp*32+lane;
    const x = linear%width, y = Math.floor(linear/width);
    const col = blockX*width+x, row = blockY*height+y;
    const exists = linear < width*height;
    const active = exists && row < rows && col < cols;
    return {lane,x,y,row,col,exists,active,
      read:active?address(row,col,cols):null,
      write:active?address(col,row,rows):null};
  });
}

// An independent scalar CPU reference, arranged as the real output shape.
export function transposeReference(rows,cols) {
  return Array.from({length:cols},(_,col)=>Array.from({length:rows},(_,row)=>row*cols+col+1));
}

export function checkTranspose(output, rows, cols, slice) {
  const expected=transposeReference(rows,cols);
  try {
    const lines=output.trim().split('\n');
    if (!lines[0].startsWith('out = ')) return false;
    if (JSON.stringify(JSON.parse(lines[0].slice(6)))!==JSON.stringify(expected)) return false;
    if (!slice) return lines.length===1;
    if (lines.length!==2 || !/^\[[\d.\s]+\]$/.test(lines[1])) return false;
    return JSON.stringify(lines[1].slice(1,-1).trim().split(/\s+/).map(Number))===
      JSON.stringify(expected.slice(0,8).map(row=>row[0]));
  } catch { return false; }
}
