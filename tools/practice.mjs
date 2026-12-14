// The sharing link must use normal controls, launch without a full tank and never change records.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launch,url,watch} from './browser.mjs';
import {JUMP} from '../src/race.js';
const root=process.env.CHECK_URL||url;
const startURL=root+'?practice=bridge';
const b=await launch();
fs.mkdirSync('qa',{recursive:true});
try{
  for(const phone of [false,true]){
    const page=await b.newPage({viewport:phone?{width:390,height:844}:{width:1366,height:768},hasTouch:phone,isMobile:phone});
    const cdp=await page.context().newCDPSession(page);
    const errors=watch(page,startURL);
    const mark=phone?'touch':'pc';
    const tap=async id=>phone?page.tap('#'+id):page.click('#'+id);
    const state=()=>page.evaluate(()=>qa.status());
    const advance=d=>page.evaluate(d=>{
      while(qa.g.mode==='run' && qa.g.d<d && qa.g.time<20)qa.g.tick(1/120);
      qa.draw();return qa.status()
    },d);
    const input=async key=>{
      if(!phone)return page.keyboard.press(key);
      const [dx,dy]={ArrowLeft:[-97,0],ArrowRight:[97,0],Space:[0,-95]}[key];
      for(const [type,t] of [['touchStart',0],['touchMove',.5],['touchEnd',1]])
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:t===1?[]:[{x:198+dx*t,y:520+dy*t,id:3}]})
    };
    const snap=async name=>page.screenshot({path:'qa/practice-'+mark+'-'+name+'.jpg',quality:93});
    await page.goto(startURL+'#qa');await page.waitForFunction(()=>!!window.qa);
    await snap('menu');assert.equal(await page.textContent('#trackLength'),'360');
    await tap('start');
    for(const mode of ['leftOnly','jumpOnly','earlySteer','latePair']){
      const ready=await state();
      assert.equal(ready.d,JUMP.practice);assert.equal(ready.score,0);assert.equal(ready.charge+ready.bridgeCharge,0);
      const high=mode==='earlySteer'||mode==='latePair';
      if(mode==='earlySteer'){
        await advance(869);await input('ArrowLeft');
        const beforeJump=await advance(898);assert(beforeJump.leftArmed);
        await snap('armed');await input('Space')
      }else if(mode==='latePair'){
        await advance(939);await input('ArrowLeft');await input('Space')
      }else{
        await advance(907);await input(mode==='leftOnly'?'ArrowLeft':'Space')
      }
      const car=await advance(942);
      assert.equal(car.upper,high);
      if(mode==='latePair')await snap('ramp');
      if(mode==='leftOnly')await snap('bypass');
      const landing=await advance(1052);
      assert.equal(landing.mode,'run');assert.equal(landing.score>=5000,high);
      await advance(1160);await input('Space');
      const final=await advance(1200);
      assert.equal(final.mode,'win');assert.equal(final.hits,0);assert.equal(final.cleared,1);
      assert.equal(await page.textContent('#meters'),'360 M');
      assert.equal(await page.textContent('#clears'),'1 / 1');
      assert.equal(await page.evaluate(()=>localStorage.getItem('rr1200sun.best')),null);
      if(mode==='latePair')await snap('finish');else await tap('again')
    }
    await tap('home');assert.equal(await page.textContent('#trackLength'),'1200');
    await tap('start');assert.equal((await state()).d,0);
    assert.deepEqual(errors,[]);
    console.log('PASS:',mark,'zero-charge jump, late confirmation at 939 m, fallback, restart, full course, no record pollution');
    await page.close()
  }
}finally{await b.close()}

