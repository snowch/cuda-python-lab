const width = 4;
const slots = 16;
const local = index => ({x:index%width,y:Math.floor(index/width)});

function products(pairs,total=0){
  return pairs.map(({inner,a,b,padded})=>{
    const product=Math.fround(a*b);
    total=Math.fround(total+product);
    return {inner,a,b,padded,product,total};
  });
}

export function dotProduct(fixture,row,col){
  const {k,n}=fixture.scalars;
  const {a,b}=fixture.buffers;
  return products(Array.from({length:k},(_,inner)=>({
    inner,a:a.values[row*k+inner],b:b.values[inner*n+col],padded:false,
  })));
}

export function matmulBlock(fixture,bx,by){
  const {m,k,n}=fixture.scalars;
  const {a,b}=fixture.buffers;
  const threads=Array.from({length:slots},(_,index)=>{
    const {x,y}=local(index);
    const row=by*width+y,col=bx*width+x;
    return {x,y,row,col,store:row<m&&col<n};
  });
  const stores=threads.filter(thread=>thread.store).length;
  const totals=threads.map(()=>0);
  const passes=[];
  for(let start=0;start<k;start+=width){
    const aTile=threads.map(({x,y,row},producer)=>{
      const inner=start+x;
      const valid=row<m&&inner<k;
      return {row,col:inner,valid,value:valid?a.values[row*k+inner]:0,producer,
        consumers:Array.from({length:width},(_,i)=>y*width+i)};
    });
    const bTile=threads.map(({x,y,col},producer)=>{
      const inner=start+y;
      const valid=inner<k&&col<n;
      return {row:inner,col,valid,value:valid?b.values[inner*n+col]:0,producer,
        consumers:Array.from({length:width},(_,i)=>i*width+x)};
    });
    const work=threads.map(({x,y},i)=>{
      const before=totals[i];
      const terms=products(Array.from({length:width},(_,offset)=>({
        inner:start+offset,a:aTile[y*width+offset].value,b:bTile[offset*width+x].value,padded:start+offset>=k,
      })),before);
      totals[i]=terms.at(-1).total;
      return {before,terms,after:totals[i]};
    });
    const reads=[...aTile,...bTile].filter(slot=>slot.valid).length;
    const inner=Math.min(width,k-start);
    passes.push({start,a:aTile,b:bTile,work,participants:threads.length,counts:{
      reads,sharedReads:slots*width*2,zeroFills:slots*2-reads,
      usefulProducts:stores*inner,paddedProducts:stores*(width-inner),
      outsideOutputProducts:(slots-stores)*width,naiveReads:stores*inner*2,stores,
    }});
  }
  return {threads,passes};
}
