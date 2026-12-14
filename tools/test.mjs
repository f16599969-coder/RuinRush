import assert from 'node:assert/strict';
import fs from 'node:fs';
import {url,launch,watch} from './browser.mjs';
import {Race,gates,clearance,HOP,FINISH,NITRO,turns,JUMP,obstacles} from '../src/race.js';
import {script} from './drive.mjs';

const report=[];
assert.equal(FINISH,1200);
assert.deepEqual(turns.map(t=>t.d),[266,341,726,814]);
assert.deepEqual(gates.map(t=>t.d),[92,423,646,1174]);
const highScore=22600,lowScore=19600;
function completed(r,high){
  assert.equal(r.mode,'win',JSON.stringify(r));
  assert.equal(r.d,FINISH);assert.equal(r.upper,high);assert.equal(r.hits,0);
  assert(r.time>35&&r.time<50);assert.equal(r.score,high?highScore:lowScore);
  assert.equal(r.cleared,4);assert.equal(r.bullseyes,4);assert.equal(r.jumps,4);
  assert.equal(r.drifts,4);assert.equal(r.perfect,4);
  assert.equal(r.charge,high?0:100);assert.equal(r.bridgeCharge,high?0:100)
}
function simulation(inputs,dt){
  const trace=[],g=new Race(e=>trace.push(e));g.start();
  let ix=0;
  for(let frame=0;frame<70/dt&&['run','crash'].includes(g.mode);frame++){
    while(ix<inputs.length&&g.d>=inputs[ix][0])g.input(inputs[ix++][1]);
    g.tick(dt)
  }
  return {mode:g.mode,why:g.why,time:g.time,d:g.d,score:g.score,upper:g.upper,
    cleared:g.cleared,bullseyes:g.bullseyes,jumps:g.hopCount,drifts:g.drifts,perfect:g.perfect,
    charge:g.charge,bridgeCharge:g.bridgeCharge,hits:g.hits,trace}
}
for(const dt of [1/144,1/60,1/30,1/22]){
  for(const high of [false,true]){
    const r=simulation(script(high),dt);
    completed(r,high);
    for(const [event,count] of Object.entries({hop:4,touchdown:4,clear:4,win:1,drift:4,pass:obstacles.length,
      collapse:1,takeoff:+high,land:+high,lower:+!high})){
      assert.equal(r.trace.filter(e=>e===event).length,count,event)
    }
    if(dt===1/60)report.push(r)
  }
  assert.equal(simulation([],dt).mode,'dead');
  for(const high of [false,true]){
    const noJumps=simulation(script(high).filter(([,k])=>k!=='jump'),dt);
    assert.equal(noJumps.mode,'dead');assert.equal(noJumps.why,'被塌方追上')
  }
  for(const lead of [26,25,19,14,10,4,2]){
    const r=simulation([[92-lead,'jump'],...script(false).slice(1)],dt);
    const ok=lead>=10&&lead<=19;
    assert.equal(r.hits,ok?0:1);assert.equal(r.cleared,ok?4:3);
    assert.equal(r.mode,'win','One bad jump should be recoverable')
  }
  const fallen=simulation(script(true).filter(([d])=>d!==1009),dt);
  assert.equal(fallen.mode,'dead');assert.equal(fallen.why,'偏离了落点');
  // A missed drift changes launch power. Even a completely empty meter permits the shortcut.
  const uncharged=simulation(script(true).filter(([d])=>![46,266,341,726,814,979,1009].includes(d)),dt);
  assert.equal(uncharged.mode,'win');assert.equal(uncharged.upper,true);assert.equal(uncharged.bridgeCharge,0);
  assert.equal(uncharged.charge,100);assert.equal(uncharged.drifts,0);
  // Left + jump is sufficient. Mid-air steering remains optional.
  completed(simulation(script(true).filter(([d])=>d!==979&&d!==1009),dt),true);
  // No steering, no jump, cancelled selection, expired reverse chord, Shift and late input.
  for(const actions of [[[905,'jump']],[[905,'up']],[[890,'left']],[[890,'left'],[904,'right'],[905,'jump']],
    [[890,'up'],[905,'left']],[[905,'jump'],[905,'right'],[905,'left']],
    [[890,'left'],[905,'nitro']],[[905,'nitro']],[[890,'left'],[941,'jump']]]){
    const low=script(false);low.splice(-1,0,...actions);
    const result=simulation(low,dt);
    completed(result,false);assert.equal(result.trace.filter(e=>e==='lower').length,1);
    assert(!result.trace.includes('takeoff'))
  }
  for(const pair of [[[905,'left'],[905,'jump']],[[905,'up'],[905,'left']],
    [[905,'jump'],[909,'left']],[[905,'left'],[938,'up']],[[938,'left'],[938,'jump']]]){
    const run=script(true);run.splice(run.findIndex(([d])=>d===890),2,...pair);
    completed(simulation(run,dt),true)
  }
}
for(const [d,allowed] of [[880.99,false],[881,true],[939.99,true],[940,false]]){
  const g=new Race();g.start();g.d=d;
  assert.equal(g.choosing,allowed);g.input('left');g.input('jump');assert.equal(g.upper,allowed)
}
for(const delay of [.19,.21]){
  const g=new Race();g.start();g.d=905;
  g.input('jump');g.time+=delay;g.input('left');assert.equal(g.upper,delay<.2)
}
for(const energy of [0,50,100]){
  const g=new Race();g.start();g.d=905;g.bridgeCharge=energy;
  g.input('left');assert(g.leftArmed);assert(!g.upper);
  g.input('right');assert(!g.leftArmed);assert(!g.upper);
  g.input('left');g.input('jump');assert(g.upper&&g.chosen);
  assert.equal(g.boostKind,'bridge');assert.equal(g.boostDuration,1.35+energy/100);
  assert.equal(g.charge,100);assert.equal(g.bridgeCharge,0);assert.equal(g.hopCount,0);
  g.start();assert(!g.leftArmed);assert(!g.chosen);assert(!g.upper)
}
// Both edges of each displayed jump band must agree with the physics.
for(const gate of gates){
  const [min,max]=clearance(gate);
  for(const [lead,ok] of [[max+.07,false],[max-.07,true],[min+.07,true],[min-.07,false]]){
    const g=new Race();g.start();g.d=gate.d-lead;g.v=30;
    for(const other of gates)if(other.d<gate.d)g.checked.add(other);
    g.input('jump');g.updateHop(g.d,gate.d+HOP.margin+.1);
    assert.equal(g.cleared,Number(ok));assert.equal(g.hits,Number(!ok));
    if(ok)assert.equal(g.credits,250)
  }
}
for(const turn of turns){
  for(const [offset,rating] of [[-16,'GOOD'],[-8,'GREAT'],[0,'PERFECT'],[12,'GREAT'],[17,'GOOD']]){
    const g=new Race();g.start();g.d=turn.d+offset;
    g.input(turn.dir>0?'right':'left');
    assert.equal(g.drifts,1);assert.equal(g.lastVerdict,rating);
    assert.equal(g.charge,100);assert(g.bridgeCharge>0&&g.bridgeCharge<=100);
    g.input(turn.dir>0?'right':'left');assert.equal(g.drifts,1)
  }
}
// A manual burn just before a turn queues the earned drift boost, preserving both rewards.
const pending=new Race();pending.start();
for(const [d,k] of script(false)){
  while(pending.d<d&&pending.mode==='run')pending.tick(1/120);
  assert.equal(pending.mode,'run');
  if(d===turns[0].d)break;
  pending.input(k)
}
pending.input('nitro');pending.input('left');pending.tick(.4);
assert(pending.boost>1&&pending.boostKind==='nitro');
assert.equal(pending.bridgeCharge,50);assert.equal(pending.charge,0);
pending.tick(1.2);assert(pending.boost>0&&pending.boostKind==='drift');
const jumper=new Race();jumper.start();
while(jumper.d<78)jumper.tick(1/120);
jumper.input('up');jumper.tick(.33);jumper.input('jump');jumper.input('down');
assert.equal(jumper.hopCount,1);assert.equal(jumper.brake,0);
const height=jumper.hop;assert(height>2);jumper.pause();jumper.tick(.5);assert.equal(jumper.hop,height);
jumper.pause();jumper.input('right');jumper.tick(.25);
assert(jumper.x>3);assert(jumper.hop>2);
jumper.start();assert.equal(jumper.hop,0);assert.equal(jumper.cleared,0);

const events=[],can=new Race(e=>events.push(e)),plain=new Race();
can.input('nitro');assert.equal(can.charge,100);assert.equal(can.bridgeCharge,0);
can.start();plain.start();can.tick(1.8);plain.tick(1.8);
can.input('nitro');assert.equal(can.boost,NITRO.seconds);
can.tick(.44);const left=can.boost;can.input('nitro');assert.equal(can.boost,left);
can.pause();can.tick(2);assert.equal(can.boost,left);
can.pause();can.tick(1.05);plain.tick(1.49);
assert(can.boost>0&&can.boost<.011);assert(Math.abs(can.v-plain.v-NITRO.speed)<.15);
can.tick(.01);assert.equal(can.boost,0);can.input('nitro');assert.equal(can.boost,0);
assert.equal(events.filter(e=>e==='nitro').length,1);
can.start();can.input('nitro');can.input('down');assert(can.brake>0);assert.equal(can.boost,0);assert.equal(can.charge,0);
can.start();while(can.d<78)can.tick(1/120);can.input('nitro');can.tick(.55);
assert.equal(can.hits,1);assert.equal(can.boost,0);assert.equal(can.charge,0);
can.start();assert.equal(can.charge,100);assert.equal(can.bridgeCharge,0);assert.equal(can.boost,0);
console.log('PASS: 1200 m simulation, 4 frame rates, both routes, left + jump timing, cancellation, drift charge, jump edges, nitro and deaths');
if(process.argv.includes('--physics')){console.log(report.map(({trace,...r})=>r));process.exit(0)}

fs.mkdirSync('qa',{recursive:true});
const b=await launch();
try{
  for(const mobile of [false,true]){
    const page=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:810},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile});
    const cdp=await page.context().newCDPSession(page),errors=watch(page,process.env.CHECK_URL);
    await page.goto((process.env.CHECK_URL||url)+'#qa');
    await page.waitForFunction(()=>!!window.qa);
    const mark=mobile?'phone':'pc',shot=async name=>page.screenshot({path:'qa/'+mark+'-'+name+'.jpg',quality:92});
    const state=()=>page.evaluate(()=>({...qa.status(),bridgeCharge:qa.g.bridgeCharge}));
    const advance=async d=>page.evaluate(([d,finish])=>{
      const g=qa.g;
      while(g.d<d&&g.mode==='run'&&g.time<65)g.tick(1/120);
      if(g.mode==='crash'&&d>=finish)g.tick(1.3);
      qa.draw();return {...qa.status(),bridgeCharge:g.bridgeCharge}
    },[d,FINISH]);
    const click=async id=>mobile?page.tap('#'+id):page.click('#'+id);
    const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const key=async k=>{
      if(k==='nitro')return mobile?click('charge'):page.keyboard.press('ShiftLeft');
      if(!mobile)return page.keyboard.press(k==='jump'?'Space':'Arrow'+k[0].toUpperCase()+k.slice(1));
      const [dx,dy]={jump:[0,-96],up:[0,-96],left:[-92,0],right:[92,0],down:[0,96]}[k];
      const data=t=>[{x:192+dx*t,y:521+dy*t,id:1}];
      await touch('touchStart',data(0));await touch('touchMove',data(.7));await touch('touchEnd',[])
    };
    await click('how');await shot('help');await click('got');
    await click('start');assert.equal((await state()).charge,100);
    if(mobile){
      const bounds=await page.locator('#charge').boundingBox();
      const steer={x:92,y:500,id:1},gas={x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2,id:2};
      await touch('touchStart',[steer]);await touch('touchStart',[steer,gas]);
      await touch('touchMove',[{...steer,x:170},gas]);await touch('touchEnd',[]);
      assert.equal((await state()).lane,1);assert.equal((await state()).boost,1.5);
      await page.keyboard.press('KeyR')
    }
    await advance(12);
    if(mobile)await key('nitro');else await page.keyboard.press('ShiftRight');
    assert.equal((await state()).boost,1.5);assert.equal((await state()).charge,0);
    const active=await advance(21);assert(active.boost>0);
    await click('pauseBtn');assert.equal((await state()).mode,'paused');await shot('pause');
    await page.evaluate(()=>qa.step(.5));assert.equal((await state()).boost,active.boost);
    await click('again');assert.equal((await state()).mode,'run');
    await key('down');assert(await page.evaluate(()=>qa.g.brake>0&&qa.g.boost===0));
    await click('sound');assert(await page.evaluate(()=>qa.audio.muted));
    await click('sound');assert(!await page.evaluate(()=>qa.audio.muted));
    await page.keyboard.press('KeyR');
    const fail=await advance(FINISH);assert.equal(fail.mode,'dead');assert.equal(fail.why,'被塌方追上');await shot('dead');report.push({mark,fail});
    for(const high of [false,true]){
      await click('again');const start=await state();assert.equal(start.d,0);assert.equal(start.charge,100);assert.equal(start.bridgeCharge,0);
      for(const [d,k] of script(high)){
        if(!high&&d===1160){
          const lock=await advance(905);assert.equal(lock.bridgeCharge,100);
          assert(!lock.leftArmed);assert(await page.isDisabled('#charge'));
          // Jump alone must never take the upper route, even with both meters full.
          await key('up');assert(!(await state()).upper);
          await shot('choice-low');const lower=await advance(1000);assert.equal(lower.upper,false);await shot('road')
        }
        if(high&&d===1160){
          const landed=await advance(JUMP.end+3);assert.equal(landed.mode,'run');assert.equal(landed.lane,0);await shot('land')
        }
        const s=await advance(d);assert.equal(s.mode,'run',JSON.stringify(s));
        const turn=turns.find(t=>t.d===d);
        if(high&&(k==='jump'||turn||d===890))await shot('input'+d);
        if(d===905){
          assert.equal(s.bridgeCharge,100);assert(s.leftArmed);assert(!s.upper);
          assert(await page.isDisabled('#charge'));
          if(mobile){
            const box=await page.locator('#charge').boundingBox();
            await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
          }else await key('nitro');
          assert(!(await state()).upper)
        }
        await key(k);
        if(d===890){const armed=await state();assert(armed.leftArmed&&!armed.upper)}
        if(k==='nitro'){
          assert.equal((await state()).boost,1.5);
          const mid=await advance(62);assert(mid.boost>0&&mid.boost<1.2);
          assert(await page.isDisabled('#charge'));
          if(mobile){
            const box=await page.locator('#charge').boundingBox();
            await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
          }else await key('nitro');
          assert.equal((await state()).boost,mid.boost);await shot('boost')
        }
        if(k==='jump'&&d!==905){
          const atGate=await advance(d+14);assert(atGate.hop>2.88);
          await key('up');assert.equal((await state()).jumps,atGate.jumps);
          if(high)await shot('hop'+d)
        }
        if(turn){
          const mid=await advance(d+14);assert.equal(mid.perfect,s.perfect+1);
          assert(mid.bridgeCharge>=s.bridgeCharge);
          if(high)await shot('drift'+d)
        }
        if(d===905){const upper=await state();assert(upper.upper);assert.equal(upper.bridgeCharge,0)}
        if(d===979){
          const air=await advance(998);assert.equal(air.lane,1);assert(air.x>2.5);await shot('air')
        }
      }
      const result=await advance(FINISH);completed(result,high);
      assert.equal((await page.textContent('#meters')).replace(/[, ]/g,''),'1200M');
      assert.match(await page.textContent('#perfect'),/4/);assert.match(await page.textContent('#clears'),/4/);
      assert.equal(await page.textContent('#hits'),'0');
      await shot(high?'win-high':'win-low');report.push({mark,result});
      console.log(mark,high?'leap':'road',result.time.toFixed(2),result.score)
    }
    await click('home');assert.equal((await state()).mode,'ready');
    await page.reload();await page.waitForFunction(()=>!!window.qa);
    assert((await page.textContent('#record')).replaceAll(',','').includes(String(highScore)));
    // Cancel once, then use a held arrow chord or two quick swipes and miss the return swipe.
    await click('start');
    for(const [d,k] of script(true)){
      if(d>=1009)break;
      await advance(d);
      if(d===890){
        await key('left');assert((await state()).leftArmed);
        await key('right');assert(!(await state()).leftArmed)
      }else if(d===905){
        if(mobile){await key('left');await key('up')}
        else{await page.keyboard.down('ArrowLeft');await key('up');await page.keyboard.up('ArrowLeft')}
        assert((await state()).upper)
      }else await key(k)
    }
    const fallen=await advance(FINISH);assert.equal(fallen.mode,'dead');assert.equal(fallen.why,'偏离了落点');
    await shot('missed-landing');await click('again');
    const fresh=await state();assert.equal(fresh.mode,'run');assert.equal(fresh.d,0);assert(!fresh.upper&&!fresh.leftArmed);assert.equal(fresh.drifts,0);
    await advance(76);await page.setViewportSize({width:844,height:390});await shot('landscape');
    await click('pauseBtn');await shot('landscape-pause');await click('home');await click('how');await shot('landscape-help');
    assert.deepEqual(errors,[]);report.push({mark,fallen,errors});await page.close()
  }
  fs.writeFileSync('qa/test-results.json',JSON.stringify(report,null,2));
  console.log('PASS: desktop and touch, both routes, 4 jumps and drifts, nitro, missed landing, crash, restart, sound toggles and records')
}finally{await b.close()}
