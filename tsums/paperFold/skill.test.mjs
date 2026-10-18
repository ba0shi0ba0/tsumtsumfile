import test from 'node:test';
import assert from 'node:assert/strict';
import definition from './definition.js';
import { makeTdkGame } from '../../tdk/testing.mjs';
import { validateDefinition } from '../../tdk/core.js';
import { makeCrease,reflect,planFold,overlapFraction,pointInPolygon } from './geometry.js';
import {getPaperFold,TUNING} from './skill.js';
const line=[{x:207,y:160},{x:207,y:560}];
function active(sl=6){const g=makeTdkGame(definition,sl);g.skillVisualsEnabled=false;assert.ok(g.skillRuntime.activateNow('paperFold',sl));return g;}
function fixture(g,count=30){const nodes=g.tsums.slice(0,count);nodes.forEach((n,i)=>{n.x=80+(i%6)*50;n.y=290+Math.floor(i/6)*48;n.vx=n.vy=0;n.spawnedAboveField=false;n.type=g.myTsum;});g.tsums=nodes;g.bombs=[];return nodes;}
function fold(g){const d=getPaperFold(g).data;d.phase='ready';g.skillRuntime.dispatchChainStart(line[0]);g.manualDragPointerId=1;g.skillRuntime.dispatchDrag(line[1]);g.skillRuntime.dispatchPointerUp(line[1]);g.manualDragPointerId=null;return d;}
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
  g.skillRuntime.update(179);assert.equal(d.phase,'folding');g.skillRuntime.update(1);assert.equal(d.phase,'settling');assert.equal(d.combo,1);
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
  const g=active(),s=getPaperFold(g),bomb=g.bombs[0];assert.ok(bomb);
  s.data.phase='ready';g.skillRuntime.dispatchChainStart({x:bomb.x,y:bomb.y});g.skillRuntime.dispatchPointerUp({x:bomb.x,y:bomb.y});
  assert.equal(bomb.dead,true);assert.equal(s.data.phase,'settling');assert.equal(s.data.combo,0);assert.equal(s.data.recycledMs,0);assert.equal(s.data.metrics.folds.length,0);
});
test('normal non-development launch cannot inherit automatic play flags',()=>{
  const g=makeTdkGame(definition);g.tdkDefinition=null;
  g.aiAutoPlay=true;g.aiLearningMode=true;g.strongestModeEnabled=true;
  g.startGame();assert.equal(g.aiAutoPlay,false);assert.equal(g.aiLearningMode,false);assert.equal(g.strongestModeEnabled,false);
  assert.equal(g.myTsum.id,'paperFold');assert.equal(g.skillSystem.maxCharge,18);
});
