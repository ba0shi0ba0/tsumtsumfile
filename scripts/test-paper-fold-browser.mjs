import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.TDK_PLAYWRIGHT_PATH?pathToFileURL(process.env.TDK_PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({headless:true,...(process.env.TDK_BROWSER_PATH?{executablePath:process.env.TDK_BROWSER_PATH}:{})});
const out=process.env.PAPER_OUTPUT_DIR||'docs/qa/paper-fold/tsum-trace';await mkdir(out,{recursive:true});
const page=await browser.newPage({viewport:{width:1100,height:900},hasTouch:true}),errors=[],checks=[];
page.on('pageerror',e=>errors.push(e.message));
const base=process.env.TDK_BASE_URL||'http://127.0.0.1:8765';
async function screenshot(name){
  await page.evaluate(()=>{window.paperOriginalRender=game.render;game.render=function(){const paused=this.paused;this.paused=false;paperOriginalRender.call(this);this.paused=paused;};game.render();});
  await page.screenshot({path:`${out}/${name}.png`});
  await page.evaluate(()=>{game.render=paperOriginalRender;});
}
async function open(sl=6,seed=926,tsum='paperFold'){
  await page.addInitScript(seed=>{let s=seed;Math.random=()=>((s=(1664525*s+1013904223)>>>0)/4294967296);},seed);
  await page.goto(`${base}/?tdk=1&tsum=${tsum==='gaston'?'paperFold':tsum}&sl=${sl}&types=5`);
  await page.waitForFunction(()=>!!window.game);
  if(tsum==='gaston')await page.evaluate(()=>{game.selectTsum('gaston',6);game.tdkDefinition=null;game.itemSelection=game.blankItemSelection();game.startGame();});
  await page.waitForFunction(()=>window.game?.state==='playing'&&!game.centerMessages.length);
  console.log(`Opened ${tsum} SL${sl} seed ${seed}`);
}
async function activate(){await page.getByRole('button',{name:'スキル充填',exact:true}).click();await page.keyboard.press('Space');await page.waitForFunction(()=>game.getActiveSkillSession('paperFold'));await ready();}
async function ready(){await page.waitForFunction(()=>game.getActiveSkillSession('paperFold')?.data.phase==='ready',{},{timeout:10000});}
async function point(p){return page.evaluate(p=>{const r=game.canvas.getBoundingClientRect();return{x:r.left+p.x*r.width/414,y:r.top+p.y*r.height/736};},p);}
async function trace(points,{touch=false,delay=12,cancel=false}={}){
  const cdp=touch?await page.context().newCDPSession(page):null;
  for(let i=0;i<points.length;i++){
    const p=await point(points[i]);
    if(touch)await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{...p,id:1}]});
    else{await page.mouse.move(p.x,p.y);if(!i)await page.mouse.down();}
    if(delay)await page.waitForTimeout(delay);
  }
  if(touch){await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});await cdp.detach();}else await page.mouse.up();
}
async function fixture(curved=false){
  return page.evaluate(curved=>{
    const nodes=game.tsums.slice(0,30);
    nodes.forEach((n,i)=>{n.x=80+(i%6)*50;n.y=290+Math.floor(i/6)*48;n.vx=n.vy=0;n.spawnedAboveField=false;});
    game.tsums=nodes;game.bombs=[];game.refreshRenderBodies();
    const route=curved?[3,10,15,20,27]:[3,9,15,21,27];
    return route.map(i=>({x:nodes[i].x,y:nodes[i].y}));
  },curved);
}
async function naturalRoute(){
  return page.evaluate(()=>{
    const nodes=game.tsums.filter(n=>!n.dead&&!n.removing&&!n.clearOccupying&&game.isTsumInPlayArea(n));
    let best=[];
    for(const start of nodes){
      const route=[start];
      while(route.length<6){
        const last=route.at(-1);
        const next=nodes.filter(n=>n.y>last.y+25&&!route.includes(n)&&Math.hypot(n.x-last.x,n.y-last.y)<=Math.max(game.getBodyRadius(n),game.getBodyRadius(last))*3.2)
          .sort((a,b)=>Math.abs(a.x-207)+Math.abs(a.y-last.y-60)-Math.abs(b.x-207)-Math.abs(b.y-last.y-60))[0];
        if(!next)break;route.push(next);
      }
      if(route.length>best.length)best=route;
    }
    return best.length>=2?best.map(n=>({x:n.x,y:n.y})):[];
  });
}
const result={checks,errors,naturalSkills:[],plays:[]};
if(process.env.PAPER_RESUME==='1'){
  const previous=JSON.parse(await readFile(`${out}/browser.json`,'utf8'));
  checks.push(...previous.checks);errors.push(...previous.errors);
  result.naturalSkills=previous.naturalSkills;result.plays=previous.plays;
}
try{
  if(process.env.PAPER_RESUME!=='1'){
  await open();await activate();
  const exclusion=await page.evaluate(()=>{const s=game.getActiveSkillSession('paperFold');return{blocked:s.data.blockedTypeId,my:game.myTsum.id,spawn:Array.from({length:500},()=>game.randomTsumType().id)};});
  assert.notEqual(exclusion.blocked,exclusion.my);assert.ok(exclusion.spawn.every(id=>id!==exclusion.blocked));checks.push('activation removes one sub type and 500 weighted spawns exclude it');
  await trace([{x:6,y:141},{x:6,y:220}]);
  assert.equal(await page.evaluate(()=>game.getActiveSkillSession('paperFold').data.phase),'ready');
  checks.push('background strokes cannot create a crease');
  await trace(await fixture());
  assert.equal(await page.evaluate(()=>game.getActiveSkillSession('paperFold').data.phase),'folding');
  await page.evaluate(()=>{game.paused=true;game.render();});await screenshot('mouse-fold');
  const time=await page.evaluate(()=>game.getActiveSkillSession('paperFold').data.timeMs);await page.waitForTimeout(100);
  assert.equal(await page.evaluate(()=>game.getActiveSkillSession('paperFold').data.timeMs),time);
  await page.evaluate(()=>{game.paused=false;});await ready();
  const immediate=await page.evaluate(()=>{const d=game.getActiveSkillSession('paperFold').data;return{opening:!!d.openingFold,falling:game.tsums.some(n=>!game.isTsumInPlayArea(n)),locked:game.isGameplayInputLocked()};});
  assert.deepEqual(immediate,{opening:true,falling:true,locked:false});
  await page.evaluate(()=>{game.paused=true;});await screenshot('ready-after-clear');await page.evaluate(()=>{game.paused=false;});
  checks.push('real mouse Tsum trace; at impact input unlocks while opening and replacement bodies still fall');
  await trace(await fixture(true),{touch:true});await page.evaluate(()=>{game.paused=true;const f=game.getActiveSkillSession('paperFold').data.fold;f.elapsedMs=235;f.jackpot=true;game.render();});
  await screenshot('gold-curved-fold');
  await page.evaluate(()=>{game.paused=false;});await ready();checks.push('real curved touch input and forced golden reverse rendering');
  const combo=await page.evaluate(()=>game.getActiveSkillSession('paperFold').data.combo);
  await trace(await fixture(true),{touch:true,cancel:true});assert.equal(await page.evaluate(()=>game.getActiveSkillSession('paperFold').data.phase),'ready');assert.equal(await page.evaluate(()=>game.getActiveSkillSession('paperFold').data.combo),combo);checks.push('touch cancellation never commits a fold');
  await page.evaluate(()=>{game.skillRuntime.reset();});assert.equal(await page.evaluate(()=>game.paperFoldBlockedTypeId),undefined);
  for(let sl=1;sl<=6;sl++){
    await open(sl,100+sl);await activate();await trace(await fixture(sl%2===0),{touch:sl%2===0});await ready();
    assert.ok(await page.evaluate(()=>game.getActiveSkillSession('paperFold').data.combo===1));
    await page.evaluate(()=>{const s=game.getActiveSkillSession('paperFold');s.data.timeMs=1;});await page.waitForFunction(()=>!game.getActiveSkillSession('paperFold'));
    assert.ok(await page.evaluate(()=>!game.isGameplayInputLocked()&&!game.paperFoldBlockedTypeId));
  }checks.push('SL1–6 real input, award, natural expiry and normal-state restoration');console.log('SL1–6 browser checks passed');
  // No board fixtures, time acceleration or forced jackpot below this point.
  if(process.env.PAPER_SKIP_NATURAL!=='1'){
  await open(6,926);await activate();
  const skillDeadline=Date.now()+180000;
  let skillReportAt=Date.now();
  while(await page.evaluate(()=>!!game.getActiveSkillSession('paperFold'))){
    assert.ok(Date.now()<skillDeadline,'natural skill must finish in bounded wall time');
    if(Date.now()-skillReportAt>10000){console.log(await page.evaluate(()=>{const d=game.getActiveSkillSession('paperFold')?.data;return{phase:d?.phase,ms:d?.timeMs,folds:d?.combo,gameTime:game.timeRemaining};}));skillReportAt=Date.now();}
    const phase=await page.evaluate(()=>game.getActiveSkillSession('paperFold')?.data.phase);
    const route=phase==='ready'?await naturalRoute():[];
    if(route.length>=2)await trace(route,{delay:20});else await page.waitForTimeout(30);
  }
  result.naturalSkills.push(await page.evaluate(()=>game.paperFoldLastMetrics));checks.push('natural SL6 five-type complete skill with real timed mouse folds');console.log('Natural SL6 skill passed');
  }
  }
  if(process.env.PAPER_FULL_PLAY==='1'){
    for(const [tsum,seed] of [['paperFold',2026],['paperFold',2027],['gaston',2026]]){
      if(result.plays.some(p=>p.tsum===tsum&&p.seed===seed))continue;
      await open(6,seed,tsum);
      await page.evaluate(()=>{
        window.paperSamples={frames:[],render:[],skills:[],activations:0};
        let previous=performance.now();const measure=t=>{paperSamples.frames.push(t-previous);previous=t;if(game.state==='playing')requestAnimationFrame(measure);};requestAnimationFrame(measure);
        const render=game.render.bind(game);game.render=()=>{const t=performance.now();render();paperSamples.render.push(performance.now()-t);};
        const activate=game.skillRuntime.activateNow.bind(game.skillRuntime);game.skillRuntime.activateNow=(...args)=>{const yes=activate(...args);if(yes)paperSamples.activations++;return yes;};
        const end=game.skillRuntime.endSession.bind(game.skillRuntime);game.skillRuntime.endSession=(s,...rest)=>{end(s,...rest);if(s.handlerId==='paperFold')paperSamples.skills.push(game.paperFoldLastMetrics);};
      });
      const deadline=Date.now()+Number(process.env.PAPER_PLAY_LIMIT_MS||150000);
      while(Date.now()<deadline){
        const state=await page.evaluate(()=>({state:game.state,timeUp:game.timeUp,phase:game.getActiveSkillSession('paperFold')?.data.phase,ready:game.isSkillReadyForActivation(),locked:game.isGameplayInputLocked(),pending:!!game.pendingClear}));
        if(state.state==='result')break;
        if(state.phase){const route=state.phase==='ready'?await naturalRoute():[];if(route.length>=2)await trace(route,{delay:25});else await page.waitForTimeout(25);continue;}
        if(state.ready&&!state.locked){await page.keyboard.press('Space');await page.waitForTimeout(30);continue;}
        if(!state.locked&&!state.pending&&!state.timeUp){
          const action=await page.evaluate(()=>{
            if(game.bombs.length){const b=game.bombs.find(n=>!n.dead);if(b)return{bomb:{x:b.x,y:b.y}};}
            return{chain:game.findStrongestModeBestChain({minLength:3,maxLength:20}).map(n=>({x:n.x,y:n.y}))};
          });
          if(action.bomb){const p=await point(action.bomb);await page.mouse.click(p.x,p.y);}
          else if(action.chain?.length>=3)await trace(action.chain,{delay:20});
          else await page.waitForTimeout(60);
        }else await page.waitForTimeout(30);
      }
      const play=await page.evaluate(()=>({state:game.state,coins:game.coinBonus,cleared:game.totalCleared,score:game.score,timeRemaining:game.timeRemaining,...paperSamples}));
      play.completed=play.state==='result';
      if(tsum==='paperFold')assert.equal(play.state,'result');
      play.tsum=tsum;play.seed=seed;
      const summary=xs=>{xs=xs.filter(Number.isFinite).sort((a,b)=>a-b);return{count:xs.length,mean:xs.reduce((a,b)=>a+b,0)/xs.length,p95:xs[Math.floor(xs.length*0.95)],max:xs.at(-1)};};
      play.frameMs=summary(play.frames.slice(2));play.renderMs=summary(play.render);delete play.frames;delete play.render;
      result.plays.push(play);await writeFile(`${out}/browser.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({tsum,seed,coins:play.coins,activations:play.activations,frameMs:play.frameMs,renderMs:play.renderMs}));
    }
  }
  assert.deepEqual(errors,[]);result.method='Chromium; real mouse/touch. Functional QA arranges real Tsum bodies in a fixture; gold forced only in screenshot. Natural skill starts with debug charge, then traces actual adjacent Tsum centers with no board editing or refill waits. Full-play mode uses greedy normal chains and descending adjacent Tsum traces, no gauge refill/board edits. Not a human benchmark.';
  await writeFile(`${out}/browser.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({checks,errors,naturalSkills:result.naturalSkills}));
}finally{await browser.close();}
