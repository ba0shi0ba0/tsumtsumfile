import { reflect, nearestPoint } from './geometry.js';
import { TUNING } from './tuning.js';
const session=g=>g.skillRuntime?.sessions?.find(s=>s.handlerId==='paperFold');
const path=(ctx,points)=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));};
export function captureSheet(game,plan){
  if(!globalThis.document)return null;
  const canvas=document.createElement('canvas');canvas.width=414;canvas.height=736;
  const c=canvas.getContext('2d');
  c.save();c.beginPath();c.ellipse(207,360,201,220,0,0,Math.PI*2);c.clip();
  c.beginPath();if(!plan.foldInside)c.rect(0,140,414,440);
  const p=plan.crease.polygon;c.moveTo(p[0].x,p[0].y);for(const v of p.slice(1))c.lineTo(v.x,v.y);c.closePath();c.clip('evenodd');
  const paper=c.createLinearGradient(20,140,390,580);paper.addColorStop(0,'#fff5d5');paper.addColorStop(0.5,'#cfdddc');paper.addColorStop(1,'#95b5bf');
  c.fillStyle=paper;c.fillRect(0,140,414,440);
  c.strokeStyle='rgba(128,100,66,0.09)';c.lineWidth=1;
  for(let y=145;y<580;y+=9){c.beginPath();c.moveTo(0,y);c.lineTo(414,y+20);c.stroke();}
  const base=document.createElement('canvas');base.width=414;base.height=736;
  base.getContext('2d').drawImage(canvas,0,0);
  for(const n of plan.moving)n.body.draw(c,false,game.elapsed);
  c.restore();
  const reverse=document.createElement('canvas');reverse.width=414;reverse.height=736;
  const back=reverse.getContext('2d');back.drawImage(canvas,0,0);
  back.globalCompositeOperation='source-atop';
  const gold=back.createLinearGradient(0,140,414,580);gold.addColorStop(0,'rgba(255,252,192,0.85)');gold.addColorStop(0.35,'rgba(213,137,16,0.7)');gold.addColorStop(0.5,'rgba(255,242,153,0.85)');gold.addColorStop(0.7,'rgba(255,191,46,0.75)');gold.addColorStop(1,'rgba(160,90,10,0.85)');
  back.fillStyle=gold;back.fillRect(0,140,414,440);
  const compress=()=>{
    const cleared=new Set(plan.targets.map(n=>n.id));
    c.clearRect(0,0,414,736);c.drawImage(base,0,0);
    c.save();c.globalCompositeOperation='source-atop';
    for(const n of plan.moving)if(!cleared.has(n.id))n.body.draw(c,false,game.elapsed);
    c.restore();
    back.globalCompositeOperation='source-over';back.clearRect(0,0,414,736);back.drawImage(canvas,0,0);
    back.globalCompositeOperation='source-atop';back.fillStyle=gold;back.fillRect(0,140,414,440);
  };
  const triangles=[];
  // Compute the deformation mesh once per fold, never in the animation loop.
  const vertex=(x,y)=>{const from={x,y},to=reflect(from,plan.crease);return {from,to,hinge:to.hinge};};
  if (plan.crease.line.every(p => nearestPoint(p, [plan.crease.line[0], plan.crease.line.at(-1)]).distance < 0.5)) {
    const start=plan.crease.line[0],end=plan.crease.line.at(-1);
    const dx=end.x-start.x,dy=end.y-start.y,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
    const first=plan.moving[0]||start;
    const sign=Math.sign((first.x-start.x)*nx+(first.y-start.y)*ny)||1;
    const linearVertex=(x,y)=>{
      const distance=(x-start.x)*nx+(y-start.y)*ny;
      return {from:{x,y},hinge:{x:x-distance*nx,y:y-distance*ny},depth:distance*sign};
    };
    const a=linearVertex(6,140),b=linearVertex(408,140),c=linearVertex(6,580),d=linearVertex(408,580);
    triangles.push([a,b,c],[b,d,c]);
    return {canvas,reverse,triangles,compress};
  }
  for(let y=140;y<580;y+=22)for(let x=6;x<408;x+=22){
    const a=vertex(x,y),b=vertex(Math.min(408,x+22),y),c=vertex(x,Math.min(580,y+22)),d=vertex(Math.min(408,x+22),Math.min(580,y+22));
    triangles.push([a,b,c],[b,d,c]);
  }
  return {canvas,reverse,triangles,compress};
}
function projected(v,fold){
  if(v.projectedAt===fold.elapsedMs&&v.screen)return v.screen;
  const t=fold.elapsedMs/TUNING.foldMs;
  const bend=t<0.64?Math.min(1,Math.max(0,(t-0.08)/0.56)):Math.max(0,1-(t-0.76)/0.24);
  const angle=Math.PI*(bend*bend*(3-2*bend)),cos=Math.cos(angle),lift=Math.sin(angle);
  const p=v.from,q=v.hinge,dx=p.x-q.x,dy=p.y-q.y;
  const depth=(v.depth??Math.min(160,Math.hypot(dx,dy)))*lift;
  const perspective=v.depth==null?1+depth/850:1;
  const screen=v.screen||(v.screen={x:0,y:0});
  screen.x=q.x+dx*cos*perspective;screen.y=q.y+dy*cos*perspective-depth*0.32;
  v.projectedAt=fold.elapsedMs;
  return screen;
}
function triangle(ctx,source,vertices,fold){
  const a=vertices[0].from,b=vertices[1].from,c=vertices[2].from;
  const p=projected(vertices[0],fold),q=projected(vertices[1],fold),r=projected(vertices[2],fold);
  const det=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);if(Math.abs(det)<0.01)return;
  const A=((q.x-p.x)*(c.y-a.y)-(r.x-p.x)*(b.y-a.y))/det;
  const B=((q.y-p.y)*(c.y-a.y)-(r.y-p.y)*(b.y-a.y))/det;
  const C=((r.x-p.x)*(b.x-a.x)-(q.x-p.x)*(c.x-a.x))/det;
  const D=((r.y-p.y)*(b.x-a.x)-(q.y-p.y)*(c.x-a.x))/det;
  // Half-pixel overlap prevents antialias cracks between adjacent paper facets.
  const cx=(p.x+q.x+r.x)/3,cy=(p.y+q.y+r.y)/3;
  const sx=Math.max(0,Math.min(a.x,b.x,c.x)-1),sy=Math.max(0,Math.min(a.y,b.y,c.y)-1);
  const sw=Math.min(source.width-sx,Math.max(a.x,b.x,c.x)-sx+1),sh=Math.min(source.height-sy,Math.max(a.y,b.y,c.y)-sy+1);
  ctx.save();ctx.beginPath();
  for(let i=0;i<3;i++){
    const v=vertices[i].screen,d=Math.hypot(v.x-cx,v.y-cy)||1;
    const x=v.x+(v.x-cx)*0.65/d,y=v.y+(v.y-cy)*0.65/d;
    if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
  }
  ctx.closePath();ctx.clip();ctx.transform(A,B,C,D,p.x-A*a.x-C*a.y,p.y-B*a.x-D*a.y);ctx.drawImage(source,sx,sy,sw,sh,sx,sy,sw,sh);ctx.restore();
}
export function hidePaperBody(game,body){
  const f=session(game)?.data.fold;
  return !!f&&f.plan.movingIds.has(body.id);
}
function drawFold(ctx,game,f,opening=false){
  ctx.save();
  if(opening)ctx.globalAlpha=Math.max(0,(TUNING.foldMs-f.elapsedMs)/(TUNING.foldMs-TUNING.impactMs));
    const t=f.elapsedMs/TUNING.foldMs;
    if(!opening){
    ctx.save();
    path(ctx,f.plan.crease.polygon);ctx.closePath();
    if(!f.plan.foldInside){ctx.rect(0,140,414,440);ctx.clip('evenodd');}else ctx.clip();
    ctx.fillStyle='#172d45';ctx.fillRect(0,140,414,440);ctx.restore();
    }
    // The complete textured sheet lifts, casts a soft shadow, turns over and opens.
    ctx.save();ctx.globalAlpha*=Math.max(0,1-Math.max(0,t-0.88)/0.12);
    if(f.sheet){
      ctx.save();ctx.shadowColor='rgba(0,8,24,0.7)';ctx.shadowBlur=16;ctx.fillStyle='rgba(0,8,24,0.28)';
      for(const v of f.plan.transforms){const p=projected(v,f);ctx.beginPath();ctx.ellipse(p.x,p.y+10,v.node.radius*1.3,v.node.radius*0.5,0,0,Math.PI*2);ctx.fill();}
      ctx.restore();
      const source=f.jackpot&&t>0.3&&t<0.86?f.sheet.reverse:f.sheet.canvas;
      for(const tri of f.sheet.triangles)triangle(ctx,source,tri,f);
      if(t>0.15&&t<0.6){
        const shine=ctx.createLinearGradient(20,180,394,530);shine.addColorStop(0,'rgba(255,255,240,0)');shine.addColorStop(0.5,'rgba(255,255,240,0.20)');shine.addColorStop(1,'rgba(255,255,240,0)');
        ctx.fillStyle=shine;ctx.fillRect(6,140,402,440);
      }
    }
    ctx.restore();
    const glow=f.jackpot?'#ffe173':'#9ffff0';
    ctx.shadowColor=glow;ctx.shadowBlur=15;ctx.strokeStyle=glow;ctx.lineWidth=3;
    path(ctx,f.plan.crease.line);ctx.stroke();ctx.shadowBlur=0;
    if(t>0.5&&t<0.85){
      const pulse=Math.sin((t-0.5)/0.35*Math.PI);
      for(const n of f.plan.targets){const p=f.plan.transformById.get(n.id)||n;
        ctx.strokeStyle=glow;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,p.y,n.radius*(1-pulse*0.4),n.radius*(1-pulse*0.75),0,0,Math.PI*2);ctx.stroke();}
    }
  ctx.restore();
}
export function drawPaperFold(ctx,game){
  const s=session(game);if(!s)return;const d=s.data,f=d.fold;
  const locked=game.paused||game.isGameplayInputLocked({ignoreActionLock:true});
  ctx.save();ctx.beginPath();ctx.ellipse(207,360,201,220,0,0,Math.PI*2);ctx.clip();
  if(d.openingFold)drawFold(ctx,game,d.openingFold,true);
  if(f)drawFold(ctx,game,f);
  if(d.stroke.length){
    ctx.strokeStyle='#b9ffef';ctx.shadowColor='#78ffe1';ctx.shadowBlur=15;ctx.lineWidth=4;ctx.lineJoin='round';ctx.lineCap='round';path(ctx,d.stroke);ctx.stroke();
    ctx.shadowBlur=0;ctx.lineWidth=2;
    for(const node of d.traceNodes){ctx.beginPath();ctx.arc(node.x,node.y,game.getBodyRadius(node)+3,0,Math.PI*2);ctx.stroke();}
  }
  if(locked){ctx.shadowBlur=0;ctx.fillStyle=`rgba(0,8,24,${TUNING.lockedBoardAlpha})`;ctx.fillRect(0,140,414,440);}
  ctx.restore();ctx.save();
  ctx.fillStyle='rgba(8,24,42,0.9)';ctx.beginPath();ctx.roundRect(65,158,284,54,15);ctx.fill();
  ctx.textAlign='center';ctx.fillStyle=f?.jackpot?'#ffe173':'#b3ffe9';ctx.font='bold 17px sans-serif';
  ctx.fillText(f?.jackpot?'GOLD BACK · JACKPOT':`PAPER FOLD  ${(d.timeMs/1000).toFixed(1)}s`,207,181);
  ctx.font='12px sans-serif';ctx.fillStyle='#fff3d4';
  const status=locked?'操作不可 · 消去中':d.phase==='drawing'?`${d.traceNodes.length}個選択 · 離して折る`:'操作OK · ツムをなぞる';
  ctx.fillText(`${d.combo} FOLDS · 巻き込み +${Math.round(Math.min(TUNING.comboCap,d.combo*TUNING.comboStep)*100)}%`,207,201);
  ctx.fillStyle=locked?'#ffd3a2':'#9bffe2';ctx.font='bold 14px sans-serif';
  ctx.fillText(status,207,232);
  ctx.restore();
}
