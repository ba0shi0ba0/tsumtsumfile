// Pure geometry, in board coordinates. A curved crease is a piecewise local
// reflection (a flexible sheet), rather than an impossible rigid curved hinge.
export const BOARD = { left: 6, right: 408, top: 140, bottom: 580 };
export const inField = p => ((p.x - 207) / 201) ** 2 + ((p.y - 360) / 220) ** 2 <= 1;
const cross = (a, b, c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const length = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
export function nearestPoint(p, line) {
  let best = { distance: Infinity };
  for (let i=1;i<line.length;i++) {
    const a=line[i-1], b=line[i], dx=b.x-a.x, dy=b.y-a.y;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy || 1)));
    const x=a.x+t*dx,y=a.y+t*dy,distance=Math.hypot(p.x-x,p.y-y);
    if(distance<best.distance) best={x,y,distance,dx,dy};
  }
  return best;
}
export function pointInPolygon(p, poly) {
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
  }
  return inside;
}
function extend(a,b) {
  const dx=a.x-b.x,dy=a.y-b.y,ts=[];
  if(dx) for(const x of [BOARD.left,BOARD.right]) {const t=(x-a.x)/dx,y=a.y+t*dy;if(t>=0&&y>=BOARD.top&&y<=BOARD.bottom)ts.push(t);}
  if(dy) for(const y of [BOARD.top,BOARD.bottom]) {const t=(y-a.y)/dy,x=a.x+t*dx;if(t>=0&&x>=BOARD.left&&x<=BOARD.right)ts.push(t);}
  const t=Math.min(...ts); return {x:a.x+t*dx,y:a.y+t*dy};
}
const perimeter = p => Math.abs(p.y-BOARD.top)<0.01 ? p.x-BOARD.left : Math.abs(p.x-BOARD.right)<0.01 ? 402+p.y-BOARD.top : Math.abs(p.y-BOARD.bottom)<0.01 ? 842+BOARD.right-p.x : 1244+BOARD.bottom-p.y;
function clippedAreaRatio(polygon) {
  // Clip against a fine convex approximation of the actual elliptical field.
  // This avoids a coarse grid choosing the wrong side for close area ties.
  const edge=Array.from({length:128},(_,i)=>({x:207+201*Math.cos(i*Math.PI/64),y:360+220*Math.sin(i*Math.PI/64)}));
  let clipped=polygon;
  for(let i=0;i<edge.length&&clipped.length;i++){
    const a=edge[i],b=edge[(i+1)%edge.length],next=[];
    for(let j=0;j<clipped.length;j++){
      const p=clipped[j],q=clipped[(j+1)%clipped.length],cp=cross(a,b,p),cq=cross(a,b,q);
      if(cp>=0)next.push(p);
      if((cp>=0)!==(cq>=0)){const t=cp/(cp-cq);next.push({x:p.x+t*(q.x-p.x),y:p.y+t*(q.y-p.y)});}
    }
    clipped=next;
  }
  const area=poly=>Math.abs(poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p.x*q.y-q.x*p.y;},0))/2;
  return area(clipped)/area(edge);
}
export function makeCrease(raw) {
  const points=[];
  for(const p of raw) {
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
    const q={x:Math.max(BOARD.left,Math.min(BOARD.right,p.x)),y:Math.max(BOARD.top,Math.min(BOARD.bottom,p.y))};
    if(!points.length||length(q,points.at(-1))>=5)points.push(q);
  }
  if(points.length<2||length(points[0],points.at(-1))<24)return null;
  // Bounded input and geometry cost; retain the whole stroke, including its end.
  const stride=Math.max(1,Math.ceil((points.length-1)/63));
  const line=points.filter((_,i)=>i%stride===0||i===points.length-1);
  line.unshift(extend(line[0],line[1]));line.push(extend(line.at(-1),line.at(-2)));
  const clean=line.filter((p,i)=>!i||length(p,line[i-1])>0.01);
  for(let i=1;i<clean.length;i++)for(let j=i+2;j<clean.length;j++) {
    const a=clean[i-1],b=clean[i],c=clean[j-1],d=clean[j];
    if(cross(a,b,c)*cross(a,b,d)<=0 && cross(c,d,a)*cross(c,d,b)<=0 &&
      Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x))<=Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x)) &&
      Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y))<=Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y)))return null;
  }
  const start=perimeter(clean.at(-1)),end=perimeter(clean[0]);
  const corners=[{x:6,y:140},{x:408,y:140},{x:408,y:580},{x:6,y:580}];
  const arc=corners.map(p=>({p,t:(perimeter(p)-start+1684)%1684})).filter(v=>v.t>0.01&&v.t<(end-start+1684)%1684).sort((a,b)=>a.t-b.t).map(v=>v.p);
  const polygon=[...clean,...arc];
  const areaRatio=clippedAreaRatio(polygon);
  if(areaRatio<1e-8||areaRatio>1-1e-8)return null;
  return {line:clean,polygon,areaRatio};
}
export function reflect(p, crease) {
  const q=nearestPoint(p,crease.line);
  return {x:2*q.x-p.x,y:2*q.y-p.y,hinge:q};
}
// Exact circle intersection, relative to the smaller disc (large Tsums supported).
export function overlapFraction(a,b) {
  const d=length(a,b),r=a.radius,s=b.radius;
  if(d>=r+s)return 0;
  if(d<=Math.abs(r-s))return 1;
  const area=r*r*Math.acos(Math.max(-1,Math.min(1,(d*d+r*r-s*s)/(2*d*r))))+s*s*Math.acos(Math.max(-1,Math.min(1,(d*d+s*s-r*r)/(2*d*s))))-0.5*Math.sqrt(Math.max(0,(-d+r+s)*(d+r-s)*(d-r+s)*(d+r+s)));
  return area/(Math.PI*Math.min(r,s)**2);
}
export function planFold(crease,nodes,{combo=0,overlap=0.15,comboStep=0.055,comboCap=0.22}={}) {
  const first=nodes.filter(n=>pointInPolygon(n,crease.polygon)),second=nodes.filter(n=>!pointInPolygon(n,crease.polygon));
  const foldInside=first.length===second.length ? crease.areaRatio<=0.5 : first.length<second.length;
  const moving=foldInside?first:second,stationary=foldInside?second:first;
  const boost=Math.min(comboCap,combo*comboStep),targets=new Set(),transforms=[];
  for(const n of nodes)if(nearestPoint(n,crease.line).distance<=n.radius*(1+boost))targets.add(n);
  for(const n of moving){
    const target=reflect(n,crease);transforms.push({node:n,from:{x:n.x,y:n.y},...target});
    if(!inField(target)||pointInPolygon(target,crease.polygon)===foldInside)continue;
    for(const b of stationary)if(overlapFraction({...target,radius:n.radius*(1+boost)},{...b,radius:b.radius*(1+boost)})>=overlap){targets.add(n);targets.add(b);}
  }
  return {crease,foldInside,moving,stationary,transforms,
    movingIds:new Set(moving.map(n=>n.id)),transformById:new Map(transforms.map(t=>[t.node.id,t])),
    targets:[...targets],boost};
}
