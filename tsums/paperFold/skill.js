import { makeCrease, planFold } from './geometry.js';
import { captureSheet } from './visuals.js';
import { calculateEffectiveClearCount } from '../../bombLogic.js';
import { collectSegmentCandidates } from '../../chainInput.js';
import { TUNING, tables } from './tuning.js';
export { TUNING, tables } from './tuning.js';
export const getPaperFold=game=>game.skillRuntime?.sessions?.find(s=>s.handlerId==='paperFold');
export const paperLocked=game=>{const d=getPaperFold(game)?.data;return !!d&&(!!game.pendingClear||(d.phase!=='ready'&&d.phase!=='drawing'));};
export const paperPhysicsPaused=game=>['drawing','folding'].includes(getPaperFold(game)?.data.phase);
const eligible=(g,n)=>!n.dead&&!n.removing&&!n.clearOccupying&&!n.isBomb&&!g.boardState.isFrozen(n)&&g.isTsumInPlayArea(n);
export function cancelPaperTrace(data) {
  data.stroke=[];data.traceNodes=[];data.gesture=null;
}
function appendTrace(game,data,pos) {
  const gesture=data.gesture;
  if(!gesture)return;
  if(pos.x===gesture.previous.x&&pos.y===gesture.previous.y)return;
  if(Math.hypot(pos.x-gesture.start.x,pos.y-gesture.start.y)>=12)gesture.moved=true;
  const {hits}=collectSegmentCandidates(gesture.previous,pos,game.tsums,
    node=>game.getBodyRadius(node),node=>eligible(game,node));
  for(const {node} of hits) {
    const last=data.traceNodes.at(-1);
    if(last===node)continue;
    // Returning to the previous Tsum undoes only the last selected segment.
    if(data.traceNodes.length>1&&data.traceNodes.at(-2)===node) {
      data.traceNodes.pop();data.stroke.pop();continue;
    }
    if(data.traceNodes.includes(node))continue;
    if(last&&Math.hypot(node.x-last.x,node.y-last.y)>
      Math.max(game.getBodyRadius(last),game.getBodyRadius(node))*TUNING.traceLinkRadiusScale)continue;
    data.traceNodes.push(node);data.stroke.push({x:node.x,y:node.y});
  }
  gesture.previous=pos;
}
function award(ctx,s,targets,jackpot=false,initial=false){
  if(!targets.length)return {coins:0,baseCoins:0};
  const g=ctx.game,before=g.coinBonus;
  const request={source:'skill',scoreMode:'mixed',clearMode:'simultaneous',targets,x:207,y:360,allowBomb:initial||TUNING.foldCreatesBomb,applyLargeTsumCorrection:true,
    correctionType:initial?'correction_0':tables.coinCorrectionType[s.level-1],chargeMultiplier:1,
    meta:{paperFold:true,paperFoldMultiplier:jackpot?tables.jackpotMultiplier[s.level-1]:1}};
  const baseCoins=g.getCoinsByClearCount(calculateEffectiveClearCount(request),'paperFold',request.correctionType,{...request,meta:{paperFold:true}});
  ctx.clear.beginClear(request);
  return {coins:g.coinBonus-before,baseCoins};
}
export default {
  id:'paperFold',
  onActivate(ctx){
    if(getPaperFold(ctx.game))return null;
    const g=ctx.game;g.cancelActiveChain();g.cancelAiChainAnimation?.();
    const s=ctx.createSession({remainingMs:Infinity,data:{phase:'ready',timeMs:tables.durationSec[ctx.level-1]*1000,combo:0,recycledMs:0,stroke:[],traceNodes:[],gesture:null,openingFold:null,metrics:{folds:[],initialCoins:0,initialClears:0,recycleCount:0,settleRecoveries:0}}});
    const subs=g.availableTypes.filter(t=>t.id!==g.myTsum.id&&g.tsums.some(n=>!n.dead&&g.boardState.getResolvedType(n).id===t.id));
    const chosen=subs[Math.min(subs.length-1,Math.floor(ctx.rng.float()*subs.length))];
    if(chosen){
      s.data.blockedTypeId=chosen.id;
      ctx.setSpawnModifier({sessionId:s.id,blockedTypeId:chosen.id});
      // Publish before refill, including the cheat spawn route.
      g.paperFoldBlockedTypeId=chosen.id;
      const targets=g.tsums.filter(n=>!n.dead&&!n.removing&&g.boardState.getResolvedType(n).id===chosen.id);
      s.data.metrics.initialClears=targets.length;s.data.metrics.initialCoins=award(ctx,s,targets,false,true).coins;
    }
    return s;
  },
  onTap(ctx,s,pos){return this.onChainStart(ctx,s,pos);},
  onChainStart(ctx,s,pos){
    const d=s.data,g=ctx.game;
    if(d.phase!=='ready'||paperLocked(g)||pos.y<140||pos.y>580)return true;
    const node=g.tsums.filter(n=>eligible(g,n)&&Math.hypot(n.x-pos.x,n.y-pos.y)<=g.getBodyRadius(n))
      .sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y))[0];
    const bomb=g.findBombAt(pos.x,pos.y);
    if(!node&&!bomb)return true;
    cancelPaperTrace(d);
    d.phase='drawing';d.gesture={start:pos,previous:pos,moved:false,bomb};
    if(node&&!bomb){d.traceNodes.push(node);d.stroke.push({x:node.x,y:node.y});}
    return true;
  },
  onDrag(ctx,s,pos){
    if(s.data.phase==='drawing'&&ctx.game.manualDragPointerId!==null)appendTrace(ctx.game,s.data,pos);
    return true;
  },
  onPointerUp(ctx,s,pos){
    const d=s.data;if(d.phase!=='drawing')return true;
    appendTrace(ctx.game,d,pos);
    const bomb=!d.gesture.moved?d.gesture.bomb:null;
    const crease=d.traceNodes.length>=2?makeCrease(d.stroke):null;
    cancelPaperTrace(d);
    if(bomb){
      d.phase='ready';ctx.game.explodeBomb(bomb);
      d.phase=ctx.game.pendingClear?'clearing':'ready';return true;
    }
    if(!crease){d.phase='ready';ctx.game.addFloatingText(207,300,'ツムを2個以上なぞって離してね','#dfffff',17,0.7);return true;}
    const nodes=ctx.game.tsums.filter(n=>eligible(ctx.game,n)).map(n=>({id:n.id,x:n.x,y:n.y,radius:ctx.game.getBodyRadius(n),body:n}));
    const plan=planFold(crease,nodes,{combo:d.combo,...TUNING});
    d.fold={plan,elapsedMs:0,jackpot:ctx.rng.float()<tables.jackpotChance[s.level-1],resolved:false,sheet:captureSheet(ctx.game,plan)};
    d.phase='folding';return true;
  },
  onTick(ctx,s,dtMs){
    const d=s.data,g=ctx.game;
    if(g.state!=='playing'){ctx.runtime.endSession(s,'cancelled');return;}
    if(d.openingFold){d.openingFold.elapsedMs+=dtMs;if(d.openingFold.elapsedMs>=TUNING.foldMs)d.openingFold=null;}
    if(d.phase==='ending'){
      if(!d.openingFold)ctx.runtime.endSession(s,g.timeUp?'timeUp':'timeout');
      return;
    }
    if(d.phase==='folding'){
      const f=d.fold;f.elapsedMs+=dtMs;
      if(!f.resolved&&f.elapsedMs>=TUNING.impactMs){
        f.sheet?.compress();
        f.resolved=true;const targets=f.plan.targets.map(n=>n.body).filter(n=>g.tsums.includes(n)&&eligible(g,n));
        const {coins,baseCoins}=award(ctx,s,targets,f.jackpot);d.combo++;
        const recovery=targets.length>=TUNING.recycleThreshold?Math.min(TUNING.recycleMs,TUNING.recycleCapMs-d.recycledMs):0;
        d.timeMs+=recovery;d.recycledMs+=recovery;if(recovery)d.metrics.recycleCount++;
        d.metrics.folds.push({cleared:targets.length,coins,jackpot:f.jackpot,baseCoins,recoveryMs:recovery,boost:f.plan.boost});
        if(f.jackpot)g.addFloatingText(207,270,`GOLD BACK! +${coins}`,'#ffe278',24,0.9);
        if(recovery)g.addFloatingText(207,310,'RECYCLE +0.25s','#9bffe2',17,0.65);
        // Clearing/refill is synchronous. Release input at impact; the opening
        // flourish continues independently and never waits for falling bodies.
        d.openingFold=f.elapsedMs<TUNING.foldMs?f:null;d.fold=null;d.phase='ready';
      }
      return;
    }
    if(d.phase==='clearing'){
      if(g.pendingClear)return;
      d.phase='ready';
    }
    if(g.pendingClear)return;
    d.timeMs=Math.max(0,d.timeMs-dtMs);
    if(!d.timeMs||g.timeUp){
      cancelPaperTrace(d);
      if(d.openingFold)d.phase='ending';
      else ctx.runtime.endSession(s,g.timeUp?'timeUp':'timeout');
    }
  },
  onEnd(ctx,s,reason){
    ctx.game.paperFoldLastMetrics={...s.data.metrics,level:s.level,recycledMs:s.data.recycledMs,remainingMs:s.data.timeMs,reason};
    delete ctx.game.paperFoldBlockedTypeId;s.data.fold=null;s.data.openingFold=null;cancelPaperTrace(s.data);
  },
  cleanupBySession(ctx,id){ctx.clearBySource(id);}
};
