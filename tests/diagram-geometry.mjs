// Measure drawn paths, arrowheads and text in CSS pixels. This helper expects
// untransformed M/H/V paths and triangular SVG markers in the viewBox.
export async function inspectConnectors(svg, endpoints) {
  return svg.evaluate((diagram, endpoints) => {
    const issues = [], clearances = [];
    const matrix = diagram.getScreenCTM(), scale = Math.hypot(matrix.a, matrix.b);
    const px = coordinate => coordinate * scale;
    const clearance = 1.25;
    const bounds = diagram.viewBox.baseVal;
    const box = ({x,y,width,height}) => [[x,y],[x+width,y],[x+width,y+height],[x,y+height]].map(p=>p.map(px));
    const edges = shape => shape.map((point,index)=>[point,shape[(index+1)%shape.length]]);
    const cross = ([a,b],[x,y]) => (b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
    const contains = (shape,p) => {
      const sides = edges(shape).map(side=>cross(side,p));
      return sides.every(value=>value>=0) || sides.every(value=>value<=0);
    };
    const pointDistance = ([a,b],p) => {
      const x=b[0]-a[0], y=b[1]-a[1];
      const fraction=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y)));
      return Math.hypot(a[0]+fraction*x-p[0],a[1]+fraction*y-p[1]);
    };
    const lineDistance = (a,b) => {
      if (cross(a,b[0])*cross(a,b[1])<0 && cross(b,a[0])*cross(b,a[1])<0) return 0;
      return Math.min(...a.map(p=>pointDistance(b,p)),...b.map(p=>pointDistance(a,p)));
    };
    const polygonDistance = (line,shape) => line.some(p=>contains(shape,p)) ? 0 :
      Math.min(...edges(shape).map(side=>lineDistance(line,side)));
    const shapeDistance = (a,b) => b.some(p=>contains(a,p)) ? 0 :
      Math.min(...edges(a).map(side=>polygonDistance(side,b)));
    const stroke = node => {
      const style=getComputedStyle(node);
      return style.stroke==='none' ? 0 : parseFloat(style.strokeWidth);
    };

    const connectors = [...diagram.querySelectorAll('path.flow')].map(path=>{
      const kind=[...path.classList].find(value=>value!=='flow');
      const commands=path.getAttribute('d').trim().match(/[A-Za-z][^A-Za-z]*/g);
      const points=[];
      for(const command of commands){
        const [u,v]=command.slice(1).trim().split(/\s+/).map(Number);
        const previous=points.at(-1);
        if(command.startsWith('M')) points.push([u,v]);
        else if(command.startsWith('H')) points.push([u,previous[1]]);
        else if(command.startsWith('V')) points.push([previous[0],u]);
        else throw Error('Unsupported connector command '+command);
      }
      const segments=points.slice(1).map((p,i)=>[points[i].map(px),p.map(px)]);
      const paint=stroke(path), radius=px(paint/2);
      const [begin,end]=points.slice(-2);
      const angle=Math.atan2(end[1]-begin[1],end[0]-begin[0]);
      const marker=diagram.querySelector(path.getAttribute('marker-end').slice(4,-1));
      const arrow=marker.querySelector('path');
      const triangle=arrow.getAttribute('d').match(/[ML][^MLZ]*/g).map(command=>
        command.slice(1).trim().split(/\s+/).map(Number));
      const visualStroke=stroke(arrow)/2;
      if (triangle.some(([x,y])=>x-visualStroke<0 || y-visualStroke<0 ||
          x+visualStroke>marker.markerWidth.baseVal.value || y+visualStroke>marker.markerHeight.baseVal.value)) {
        issues.push(kind+' marker is clipped by its own viewport');
      }
      const units=marker.getAttribute('markerUnits')==='userSpaceOnUse' ? 1 : paint;
      const head=triangle.map(([x,y])=>{
        const along=(x-marker.refX.baseVal.value)*units;
        const side=(y-marker.refY.baseVal.value)*units;
        return [px(end[0]+Math.cos(angle)*along-Math.sin(angle)*side),
          px(end[1]+Math.sin(angle)*along+Math.cos(angle)*side)];
      });
      const headRadius=px(visualStroke*units);
      const viewport=box(bounds);
      if(head.some(([x,y])=>x-headRadius<viewport[0][0] || y-headRadius<viewport[0][1] ||
          x+headRadius>viewport[2][0] || y+headRadius>viewport[2][1])) issues.push(kind+' marker is clipped by the diagram');
      return {kind,segments,radius,head,headRadius};
    });

    for(const [index,a] of connectors.entries()){
      for(const b of connectors.slice(index+1)){
        const gap=Math.min(
          ...a.segments.flatMap(line=>b.segments.map(other=>lineDistance(line,other)-a.radius-b.radius)),
          ...a.segments.map(line=>polygonDistance(line,b.head)-a.radius-b.headRadius),
          ...b.segments.map(line=>polygonDistance(line,a.head)-b.radius-a.headRadius),
          shapeDistance(a.head,b.head)-a.headRadius-b.headRadius);
        clearances.push({between:[a.kind,b.kind],gap});
        if(gap<clearance) issues.push(a.kind+'/'+b.kind+' connector clearance '+gap.toFixed(2)+' px');
      }
      for(const label of diagram.querySelectorAll('text')){
        const outline=box(label.getBBox());
        const gap=Math.min(...a.segments.map(line=>polygonDistance(line,outline)-a.radius),
          shapeDistance(a.head,outline)-a.headRadius);
        if(gap<clearance) issues.push(a.kind+' overlaps label '+label.textContent+' (gap '+gap.toFixed(2)+' px)');
      }
      for(const object of diagram.querySelectorAll('[data-diagram-object]')){
        const name=object.dataset.diagramObject, outline=box(object.getBBox()), radius=px(stroke(object)/2);
        const [start,end]=endpoints[a.kind] ?? [];
        if(a.segments.some((line,index)=>!(index===0 && name===start) &&
            !(index===a.segments.length-1 && name===end) && polygonDistance(line,outline)<a.radius+radius) ||
            (name!==end && shapeDistance(a.head,outline)<a.headRadius+radius)) {
          issues.push(a.kind+' overlaps object '+name);
        }
      }
    }
    return {issues,clearances,connectors:connectors.length};
  },endpoints);
}
