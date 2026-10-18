import { makeCrease, planFold } from './geometry.js';
import { captureSheet } from './visuals.js';
import { calculateEffectiveClearCount } from '../../bombLogic.js';
import { TUNING, tables } from './tuning.js';
export { TUNING, tables } from './tuning.js';
export const getPaperFold=game=>game.skillRuntime?.sessions?.find(s=>s.handlerId==='paperFold');
export const paperLocked=game=>{const d=getPaperFold(game)?.data;return !!d&&d.phase!=='ready'&&d.phase!=='drawing';};
export const paperPhysicsPaused=game=>['drawing','folding'].includes(getPaperFold(game)?.data.phase);
const eligible=(g,n)=>!n.dead&&!n.removing&&!n.clearOccupying&&!n.isBomb&&!g.boardState.isFrozen(n)&&g.isTsumInPlayArea(n);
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
    const s=ctx.createSession({remainingMs:Infinity,data:{phase:'settling',settleMs:0,timeMs:tables.durationSec[ctx.level-1]*1000,combo:0,recycledMs:0,stroke:[],metrics:{folds:[],initialCoins:0,initialClears:0,recycleCount:0,settleRecoveries:0}}});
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
    if(s.data.phase==='ready'&&pos.y>=140&&pos.y<=580){s.data.phase='drawing';s.data.stroke=[pos];}
    return true;
  },
  onDrag(ctx,s,pos){
    const d=s.data;if(d.phase==='drawing'&&ctx.game.manualDragPointerId!==null){
      const last=d.stroke.at(-1);if(Math.hypot(pos.x-last.x,pos.y-last.y)>=5)d.stroke.push(pos);
      if(d.stroke.length>512)d.stroke=d.stroke.filter((_,i)=>i%2===0||i===d.stroke.length-1);
    }return true;
  },
  onPointerUp(ctx,s,pos){
    const d=s.data;if(d.phase!=='drawing')return true;
    d.stroke.push(pos);
    const start=d.stroke[0];
    const tap=d.stroke.every(p=>Math.hypot(p.x-start.x,p.y-start.y)<12);
    const bomb=tap?ctx.game.findBombAt(start.x,start.y):null;
    const crease=makeCrease(d.stroke);d.stroke=[];
    if(bomb){
      d.phase='ready';ctx.game.explodeBomb(bomb);
      d.phase='settling';d.settleMs=0;return true;
    }
    if(!crease){d.phase='ready';ctx.game.addFloatingText(207,300,'交差せず、少し長くなぞってね','#dfffff',17,0.7);return true;}
    const nodes=ctx.game.tsums.filter(n=>eligible(ctx.game,n)).map(n=>({id:n.id,x:n.x,y:n.y,radius:ctx.game.getBodyRadius(n),body:n}));
    const plan=planFold(crease,nodes,{combo:d.combo,...TUNING});
    d.fold={plan,elapsedMs:0,jackpot:ctx.rng.float()<tables.jackpotChance[s.level-1],resolved:false,sheet:captureSheet(ctx.game,plan)};
    d.phase='folding';return true;
  },
  onTick(ctx,s,dtMs){
    const d=s.data,g=ctx.game;
    if(g.state!=='playing'){ctx.runtime.endSession(s,'cancelled');return;}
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
      }
      if(f.elapsedMs>=TUNING.foldMs){d.fold=null;d.phase='settling';d.settleMs=0;}
      return;
    }
    if(d.phase==='settling'){
      d.settleMs+=dtMs;
      const nodes=g.tsums.filter(n=>!n.dead&&!n.removing);
      if(!g.pendingClear&&d.settleMs>=TUNING.settleMinMs&&nodes.length&&nodes.every(n=>g.isTsumInPlayArea(n))){d.phase='ready';}
      // Exceptional stuck spawn: keep the skill usable, with telemetry.
      else if(!g.pendingClear&&d.settleMs>3000&&nodes.filter(n=>eligible(g,n)).length>=12){d.metrics.settleRecoveries++;d.phase='ready';}
      if(g.timeUp)ctx.runtime.endSession(s,'timeUp');return;
    }
    d.timeMs=Math.max(0,d.timeMs-dtMs);
    if(!d.timeMs||g.timeUp){d.stroke=[];ctx.runtime.endSession(s,'timeout');}
  },
  onEnd(ctx,s,reason){
    ctx.game.paperFoldLastMetrics={...s.data.metrics,level:s.level,recycledMs:s.data.recycledMs,remainingMs:s.data.timeMs,reason};
    delete ctx.game.paperFoldBlockedTypeId;s.data.fold=null;s.data.stroke=[];
  },
  cleanupBySession(ctx,id){ctx.clearBySource(id);}
};
