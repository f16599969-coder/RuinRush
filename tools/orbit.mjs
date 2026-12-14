import {launch,url,watch} from './browser.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const b=await launch();
fs.mkdirSync('qa',{recursive:true});
try{
  for(const touch of [false,true]){
    const w=touch?390:1280,h=touch?844:720;
    const p=await b.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch});
    let errors=watch(p),cdp=await p.context().newCDPSession(p);
    await p.goto(url+'#qa');await p.waitForFunction(()=>window.qa);
    const step=async n=>p.evaluate(n=>{for(let i=0;i<n;i++)qa.step(.07)},n);
    const point=async(type,x,y)=>{
      if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:type==='End'?[]:[{id:5,x,y}]});
      else if(type==='Start'){await p.mouse.move(x,y);await p.mouse.down()}
      else if(type==='Move')await p.mouse.move(x,y);
      else await p.mouse.up()
    };
    await step(2);await point('Start',w*.79,.51*h);
    for(const [i,dx] of [.14,.27,.39,.52,.66].entries()){
      await point('Move',w*.79-dx*Math.min(w*.94,h*1.36),(.51+(i%3)*.099)*h);
      await step(6);assert(await p.evaluate(()=>document.body.classList.contains('inspecting')));
      await p.waitForFunction(()=>getComputedStyle(document.querySelector('#menu')).opacity==='0');
      await p.screenshot({path:'qa/inspect-'+w+'-'+i+'.jpg',quality:93})
    }
    await point('End');await step(34);
    assert(await p.evaluate(()=>!document.body.classList.contains('inspecting')&&qa.g.mode==='ready'));
    await p.locator('#start')[touch?'tap':'click']();assert.equal(await p.evaluate(()=>qa.g.mode),'run');
    assert.deepEqual(errors,[]);await p.close()
  }
  console.log('PASS: mouse + touch orbit, recenter and start')
}finally{await b.close()}
