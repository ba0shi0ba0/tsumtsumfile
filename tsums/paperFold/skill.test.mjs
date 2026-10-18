import test from 'node:test';
import assert from 'node:assert/strict';
import definition from './definition.js';
import { makeTdkGame } from '../../tdk/testing.mjs';
import { validateDefinition } from '../../tdk/core.js';
import { makeCrease,reflect,planFold,overlapFraction,pointInPolygon } from './geometry.js';
import {getPaperFold,TUNING} from './skill.js';
import {drawPaperFold} from './visuals.js';
const line=[{x:207,y:160},{x:207,y:560}];
function active(sl=6){const g=makeTdkGame(definition,sl);g.skillVisualsEnabled=false;assert.ok(g.skillRuntime.activateNow('paperFold',sl));return g;}
function fixture(g,count=30){const nodes=g.tsums.slice(0,count);nodes.forEach((n,i)=>{n.x=80+(i%6)*50;n.y=290+Math.floor(i/6)*48;n.vx=n.vy=0;n.spawnedAboveField=false;n.type=g.myTsum;});g.tsums=nodes;g.bombs=[];return nodes;}
function fold(g){
  const d=getPaperFold(g).data,points=g.tsums.filter((_,i)=>i%6===3).map(n=>({x:n.x,y:n.y}));
  assert.equal(d.phase,'ready');g.manualDragPointerId=1;g.skillRuntime.dispatchChainStart(points[0]);
  for(const p of points.slice(1))g.skillRuntime.dispatchDrag(p);
  g.skillRuntime.dispatchPointerUp(points.at(-1));g.manualDragPointerId=null;return d;
}
test('SL1–6 selection, cost, duration, exclusion weights and full cleanup',()=>{
  validateDefinition(definition);
  for(let sl=1;sl<=6;sl++){
    const g=active(sl),s=getPaperFold(g),blocked=s.data.blockedTypeId;
    assert.equal(s.data.timeMs,definition.tables.durationSec[sl-1]*1000);assert.equal(definition.tables.cost[sl-1],18);
    assert.notEqual(blocked,g.myTsum.id);assert.ok(g.tsums.every(n=>n.type.id!==blocked));
    for(let i=0;i<300;i++)assert.notEqual(g.randomTsumType().id,blocked);
    g.cheatEnabled=true;g.cheatSettings.myTsumChance=30;
    for(let i=0;i<100;i++)assert.notEqual(g.randomTsumType().id,blocked);
    assert.equal(s.data.combo,0);assert.equal(s.data.recycledMs,0);
    assert.equal(g.skillRuntime.activateNow('paperFold',sl),false);
    g.skillRuntime.reset();assert.equal(g.paperFoldBlockedTypeId,undefined);assert.equal(g.boardState.spawnModifierLayer.size,0);
    assert.equal(g.isGameplayInputLocked(),false);assert.equal(g.getCurrentGameplayPauseState().physicsPaused,false);
  }
});
test('straight and curved local reflection, reversal invariance, count before area, exact overlap',()=>{
  const c=makeCrease(line);assert.ok(c);assert.equal(reflect({x:140,y:350},c).x,274);
  const nodes=[{id:1,x:120,y:350,radius:29},{id:2,x:294,y:350,radius:29},{id:3,x:320,y:420,radius:29}];
  const p=planFold(c,nodes);assert.deepEqual(p.moving.map(n=>n.id),[1]);assert.deepEqual(p.targets.map(n=>n.id).sort(),[1,2]);
  const reverse=planFold(makeCrease([...line].reverse()),nodes);assert.deepEqual(reverse.targets.map(n=>n.id).sort(),[1,2]);
  const curve=makeCrease([{x:100,y:170},{x:160,y:240},{x:230,y:340},{x:180,y:440},{x:160,y:550}]);assert.ok(curve);
  const q=reflect({x:280,y:350},curve);assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.y));assert.ok(Math.abs(q.x-134)>5);
  assert.equal(overlapFraction({x:0,y:0,radius:29},{x:58,y:0,radius:29}),0);
  assert.ok(Math.abs(overlapFraction({x:0,y:0,radius:29},{x:40,y:0,radius:29})-0.197)<0.01);
  const tied=planFold(makeCrease([{x:120,y:160},{x:120,y:550}]),[{x:80,y:360,radius:10},{x:260,y:360,radius:10}]);assert.equal(tied.moving[0].x,80);
  assert.equal(pointInPolygon({x:80,y:360},tied.crease.polygon),tied.foldInside);
});
test('reject taps, short, nonfinite, self crossings; bounded long curves',()=>{
  for(const input of [[],[{x:1,y:1}], [{x:200,y:300},{x:203,y:302}], [{x:NaN,y:2},{x:40,y:4}], [{x:100,y:200},{x:300,y:500},{x:100,y:500},{x:300,y:200}]])assert.equal(makeCrease(input),null);
  const c=makeCrease(Array.from({length:10000},(_,i)=>({x:207+30*Math.sin(i/2000),y:150+i*0.04})));assert.ok(c);assert.ok(c.line.length<=66);
});
test('500 ms fold, one award, cap recycle, golden coins, bomb/gauge, paused skill time and reset',()=>{
  const g=active(),nodes=fixture(g),d=fold(g);assert.equal(d.phase,'folding');assert.equal(g.getCurrentGameplayPauseState().physicsPaused,true);
  const time=d.timeMs,before=g.coinBonus,cleared=g.totalCleared;
  d.fold.jackpot=true;
  const count=d.fold.plan.targets.length;
  const expected=g.getCoinsByClearCount(count,'paperFold','correction_-1',{meta:{paperFoldMultiplier:2.5}});
  g.skillRuntime.update(319);assert.equal(g.totalCleared,cleared);assert.equal(d.timeMs,time);
  g.skillRuntime.update(1);assert.equal(g.totalCleared-cleared,count);assert.equal(g.coinBonus-before,expected);
  assert.ok(g.score>0);assert.equal(g.bombs.length,0);assert.ok(g.skillChargeFlights.length>0);
  assert.equal(d.phase,'ready');assert.equal(d.fold,null);assert.equal(d.openingFold.elapsedMs,320);
  assert.equal(g.isGameplayInputLocked(),false);assert.equal(g.getCurrentGameplayPauseState().physicsPaused,false);
  g.skillRuntime.update(179);assert.equal(d.phase,'ready');assert.ok(d.openingFold);g.skillRuntime.update(1);assert.equal(d.openingFold,null);assert.equal(d.combo,1);
  assert.equal(g.totalCleared-cleared,count);assert.equal(new Set(nodes.map(n=>n.id)).size,nodes.length);
  for(let i=0;i<8;i++){fixture(g);fold(g);g.skillRuntime.update(500);}
  assert.equal(d.recycledMs,TUNING.recycleCapMs);assert.equal(d.metrics.recycleCount,6);
  d.phase='ready';d.timeMs=1;g.skillRuntime.update(2);assert.equal(getPaperFold(g),undefined);assert.equal(g.paperFoldBlockedTypeId,undefined);
  assert.equal(g.getCurrentGameplayPauseState().physicsPaused,false);
});
test('combo expands only crease/overlap, invalid stroke and pause cancel safely',()=>{
  const g=active();fixture(g);const d=fold(g),base=d.fold.plan.targets.length;
  assert.equal(d.fold.plan.boost,0);g.skillRuntime.update(500);fixture(g);fold(g);assert.ok(d.fold.plan.boost>0);assert.ok(d.fold.plan.targets.length>=base);
  d.fold=null;d.phase='ready';g.skillRuntime.dispatchChainStart({x:100,y:300});g.skillRuntime.dispatchPointerUp({x:102,y:302});assert.equal(d.phase,'ready');
  g.skillRuntime.dispatchChainStart({x:100,y:300});g.cancelInputForPause();assert.equal(d.phase,'ready');assert.deepEqual(d.stroke,[]);
});
test('game timer expiry during folding waits for one complete fold and restores the board',()=>{
  const g=active();fixture(g);const d=fold(g),before=g.totalCleared,count=d.fold.plan.targets.length;
  const originals=g.tsums.map(n=>[n,n.x,n.y]);g.feverSystem.active=true;g.timeRemaining=0.001;
  for(let i=0;i<18;i++)g.update(1/60);
  assert.ok(g.timeUp);assert.equal(d.phase,'folding');assert.equal(g.totalCleared,before);
  assert.ok(originals.every(([n,x,y])=>n.x===x&&n.y===y));
  for(let i=0;i<20;i++)g.update(1/60);
  assert.equal(g.totalCleared-before,count);assert.equal(getPaperFold(g),undefined);
  assert.equal(g.paperFoldBlockedTypeId,undefined);assert.equal(g.getCurrentGameplayPauseState().physicsPaused,false);
});
test('crease break is independent, unmatched bodies survive, overlap never mutates positions',()=>{
  const c=makeCrease(line);
  const nodes=[{id:1,x:100,y:350,radius:20},{id:2,x:207,y:470,radius:20},{id:3,x:360,y:400,radius:20}];
  const before=structuredClone(nodes),p=planFold(c,nodes);
  assert.deepEqual(p.targets.map(n=>n.id),[2]);assert.deepEqual(nodes,before);
  const crowded=[{id:1,x:140,y:350,radius:29},{id:2,x:274,y:350,radius:29},{id:3,x:282,y:350,radius:29}];
  const matches=planFold(c,crowded).targets;assert.equal(matches.length,3);assert.equal(new Set(matches).size,3);
});
test('a short bomb tap uses existing bomb awards without fold combo or recycle',()=>{
  const g=active(),s=getPaperFold(g),nodes=fixture(g,12);
  g.clearPipeline.beginClear({source:'skill',clearMode:'simultaneous',targets:nodes.slice(0,7),allowBomb:true,x:207,y:360,correctionType:'correction_0'});
  const bomb=g.bombs[0];assert.ok(bomb);
  s.data.phase='ready';g.skillRuntime.dispatchChainStart({x:bomb.x,y:bomb.y});g.skillRuntime.dispatchPointerUp({x:bomb.x,y:bomb.y});
  assert.equal(bomb.dead,true);assert.equal(s.data.phase,g.pendingClear?'clearing':'ready');assert.equal(s.data.combo,0);assert.equal(s.data.recycledMs,0);assert.equal(s.data.metrics.folds.length,0);
});
test('normal non-development launch cannot inherit automatic play flags',()=>{
  const g=makeTdkGame(definition);g.tdkDefinition=null;
  g.aiAutoPlay=true;g.aiLearningMode=true;g.strongestModeEnabled=true;
  g.startGame();assert.equal(g.aiAutoPlay,false);assert.equal(g.aiLearningMode,false);assert.equal(g.strongestModeEnabled,false);
  assert.equal(g.myTsum.id,'paperFold');assert.equal(g.skillSystem.maxCharge,18);
});
test('air strokes cannot fold; actual touched Tsum centers define the crease across types',()=>{
  const g=active(),nodes=fixture(g),d=getPaperFold(g).data;
  g.manualDragPointerId=1;
  g.skillRuntime.dispatchChainStart({x:207,y:180});g.skillRuntime.dispatchDrag({x:207,y:550});g.skillRuntime.dispatchPointerUp({x:207,y:550});
  assert.equal(d.phase,'ready');assert.equal(d.fold,undefined);assert.equal(d.combo,0);
  const path=[nodes[3],nodes[9],nodes[15]];path[1].type=g.availableTypes.find(t=>t.id!==g.myTsum.id&&t.id!==d.blockedTypeId);
  g.skillRuntime.dispatchChainStart({x:path[0].x+9,y:path[0].y});
  g.skillRuntime.dispatchDrag({x:path[1].x+11,y:path[1].y});
  g.skillRuntime.dispatchDrag({x:path[2].x+8,y:path[2].y});
  assert.deepEqual(d.stroke,path.map(n=>({x:n.x,y:n.y})));assert.deepEqual(d.traceNodes,path);
  g.skillRuntime.dispatchPointerUp({x:path[2].x+8,y:path[2].y});
  assert.equal(d.phase,'folding');assert.ok(d.fold.plan.crease.line.every(p=>p.x===230));
});
test('segment sampling, backtracking and long gaps cannot invent crease points',()=>{
  const g=active(),nodes=fixture(g),d=getPaperFold(g).data;
  g.manualDragPointerId=1;g.skillRuntime.dispatchChainStart(nodes[3]);g.skillRuntime.dispatchDrag(nodes[15]);
  assert.deepEqual(d.traceNodes,[nodes[3],nodes[9],nodes[15]]);
  g.skillRuntime.dispatchDrag(nodes[9]);assert.deepEqual(d.traceNodes,[nodes[3],nodes[9]]);
  g.skillRuntime.dispatchDrag({x:390,y:550});assert.ok(d.stroke.every(p=>nodes.some(n=>n.x===p.x&&n.y===p.y)));
  g.cancelInputForPause();assert.deepEqual(d.traceNodes,[]);assert.equal(d.gesture,null);
  const a=nodes[0],b=nodes[1];a.x=90;a.y=250;b.x=330;b.y=450;g.tsums=[a,b];
  g.manualDragPointerId=1;g.skillRuntime.dispatchChainStart(a);g.skillRuntime.dispatchDrag(b);
  assert.deepEqual(d.traceNodes,[a]);g.skillRuntime.dispatchPointerUp(b);assert.equal(d.phase,'ready');assert.equal(d.combo,0);
});
test('coalesced pointer samples preserve Tsum touches along a fast curved stroke',()=>{
  const g=active(),nodes=fixture(g),d=getPaperFold(g).data;
  g.canvas.getBoundingClientRect=()=>({left:0,top:0,width:414,height:736});
  g.manualDragPointerId=1;g.skillRuntime.dispatchChainStart(nodes[3]);
  g.onPointerMove({pointerId:1,clientX:nodes[15].x,clientY:nodes[15].y,
    getCoalescedEvents:()=>[{clientX:nodes[10].x,clientY:nodes[10].y}]});
  assert.deepEqual(d.traceNodes,[nodes[3],nodes[10],nodes[15]]);
});
test('activation and impact allow immediate input with offscreen replacements still falling',()=>{
  const g=active(),d=getPaperFold(g).data;assert.equal(d.phase,'ready');assert.equal(g.isGameplayInputLocked(),false);
  fixture(g);fold(g);g.skillRuntime.update(TUNING.impactMs);
  assert.equal(d.phase,'ready');assert.ok(g.tsums.some(n=>!g.isTsumInPlayArea(n)));assert.ok(d.openingFold);
  const survivor=g.tsums.find(n=>g.isTsumInPlayArea(n));assert.ok(survivor);
  g.manualDragPointerId=2;g.skillRuntime.dispatchChainStart(survivor);
  assert.equal(d.phase,'drawing');assert.equal(d.traceNodes[0],survivor);assert.equal(g.isGameplayInputLocked(),false);
});
test('only unavailable skill input darkens the board and ready is visibly labelled',()=>{
  const g=active(),d=getPaperFold(g).data,rects=[],labels=[],values={globalAlpha:1};
  const ctx=new Proxy({}, {get:(_,key)=>key in values?values[key]:key==='fillRect'?()=>rects.push(values.fillStyle):key==='fillText'?(text)=>labels.push(text):()=>{},set:(_,key,value)=>{values[key]=value;return true;}});
  drawPaperFold(ctx,g);assert.ok(labels.includes('操作OK · ツムをなぞる'));assert.ok(!rects.includes(`rgba(0,8,24,${TUNING.lockedBoardAlpha})`));
  rects.length=0;labels.length=0;fixture(g);fold(g);drawPaperFold(ctx,g);
  assert.ok(rects.includes(`rgba(0,8,24,${TUNING.lockedBoardAlpha})`));assert.ok(labels.includes('操作不可 · 消去中'));
  g.skillRuntime.update(TUNING.impactMs);rects.length=0;labels.length=0;drawPaperFold(ctx,g);
  assert.ok(!rects.includes(`rgba(0,8,24,${TUNING.lockedBoardAlpha})`));assert.ok(labels.includes('操作OK · ツムをなぞる'));
});
