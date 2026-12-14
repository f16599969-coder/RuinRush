import assert from 'node:assert/strict';
import {launch,url} from './browser.mjs';
import fs from 'node:fs';
// Evaluate HUD states separately from driving tests so every size checks the narrowest prompts.
function inspectHud(){
  const bad=[],samples=[];
  const ids=['.place','#actions','#clock','.speed','#charge','#collapseBar','#bridgeMeter','#cue'];
  const inside=r=>r.left>=-.5&&r.top>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5;
  const overlap=(a,b)=>a.right>b.left+.5&&b.right>a.left+.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5;
  for(const [d,energy,leftArmed=false] of [[78,0],[266,0],[341,50],[722,100],[905,0],[905,100],[905,0,true],[939,100,true],[995,0],[1160,0]]){
    const g=qa.g;
    g.reset();Object.assign(g,{mode:'run',d,time:d/29,v:32,charge:d>266?0:100,bridgeCharge:energy,leftArmed,upper:d===995,chosen:d>=940});
    qa.ui.draw(true);
    const rects=[];
    for(const key of ids){
      const r=document.querySelector(key).getBoundingClientRect();
      if(!r.width||!r.height)continue;
      if(!inside(r))bad.push([d,key,'outside']);
      for(const [other,q] of rects)if(overlap(q,r))bad.push([d,key,other]);
      rects.push([key,r])
    }
    const cue=document.querySelector('#cue'),button=document.querySelector('#charge');
    if(cue.hidden)bad.push([d,'cue missing']);
    if(d>=881&&d<1100&&!button.disabled)bad.push([d,'unexpected nitro shortcut',energy]);
    if(d>=881&&d<940&&cue.dataset.kind!=='air')bad.push([d,'fork cue',energy,leftArmed]);
    const meter=document.querySelector('#bridgeMeter');
    if(meter.hidden===(d>=216&&d<881))bad.push([d,'charge bar visibility']);
    if(!meter.hidden&&document.querySelector('#bridgeEnergy').textContent!==energy+'%')bad.push([d,'charge bar amount']);
    samples.push({d,energy,leftArmed,kind:cue.dataset.kind,title:document.querySelector('#cueTitle').textContent,button:button.getAttribute('aria-label')})
  }
  return {bad,samples}
}
const b=await launch();
fs.mkdirSync('qa',{recursive:true});
try{
 const page=await b.newPage({viewport:{width:1366,height:768},hasTouch:true});
 let errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const target=process.env.CHECK_URL||url;
 await page.goto(target+'#qa');
 await page.waitForFunction(()=>document.getElementById('loading').hidden&&!!window.qa);
 const boxes=[];
 for(let [w,h] of [[1366,768],[320,568],[375,812],[393,852],[428,926],[768,1024],[1024,768],[844,390],[667,375],[1280,720],[1920,1080],[2560,1080]]){
   await page.setViewportSize({width:w,height:h});
   await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res))));
   const data=await page.evaluate(()=>{
     let bad=[],buttons=[];
     for(let id of ['start','guides','record','actions']){
       let r=document.getElementById(id).getBoundingClientRect();
       if(r.x<0||r.y<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5)bad.push(id);
       if(id==='start')buttons.push([r.width,r.height])
     }
     let h=document.querySelector('h1').getBoundingClientRect();
     if(h.left<0||h.right>innerWidth)bad.push('title');
     return {bad,buttons}
   });
   if(data.bad.length)errors.push(w+'x'+h+' '+data.bad.join(','));
   await page.screenshot({path:'qa/layout-'+w+'.jpg',quality:92});
   await page.tap('#how');
   let rect=await page.locator('#guide').boundingBox();
   if(!rect||rect.y<0||rect.y+rect.height>h+.5)errors.push(w+'x'+h+' help dialog');
   await page.tap('#got');
   assert.equal(await page.locator('body').getAttribute('data-mode'),'ready');
   await page.tap('#start');
   const charge=await page.locator('#charge').boundingBox();
   if(!charge||charge.x<0||charge.y<0||charge.x+charge.width>w+.5||charge.y+charge.height>h+.5||charge.height<43.5)errors.push(w+'x'+h+' nitro bounds');
   const overlap=await page.evaluate(()=>{
     const rect=id=>document.querySelector(id).getBoundingClientRect();
     const intersects=(a,b)=>a.right>b.left&&b.right>a.left&&a.top<b.bottom&&b.top<a.bottom;
     const pairs=[['.speed','#collapseBar'],['.speed','#charge'],['#charge','#collapseBar'],['#clock','#actions'],['.place','#actions'],['.place','#clock']];
     return pairs.filter(([a,b])=>intersects(rect(a),rect(b)))
   });
   if(overlap.length)errors.push(w+'x'+h+' overlap '+JSON.stringify(overlap));
   await page.tap('#charge');
   assert.equal(await page.evaluate(()=>qa.g.boost),1.5);
   const hud=await page.evaluate(inspectHud);
   if(hud.bad.length)errors.push(w+'x'+h+' HUD '+JSON.stringify(hud.bad));
   await page.tap('#pauseBtn');
   const results=await page.locator('#results').boundingBox();
   if(!results||results.y<0||results.y+results.height>h+.5)errors.push(w+'x'+h+' result dialog');
   await page.tap('#home');
   boxes.push({w,h,...data,charge,checkpoints:hud.samples})
 }
 await page.setViewportSize({width:1280,height:720});await page.click('#start');
 await page.evaluate(()=>qa.step(2.2,true));
 assert.equal(await page.locator('body').getAttribute('data-mode'),'run');
 await page.keyboard.press('Escape');assert.equal(await page.locator('body').getAttribute('data-mode'),'paused');
 await page.click('#home');assert.equal(await page.locator('body').getAttribute('data-mode'),'ready');
 fs.writeFileSync('qa/layout.json',JSON.stringify({target:target.slice(0,4),boxes,errors},null,2));
 assert.deepEqual(errors,[]);console.log('PASS: 12 sizes × 10 HUD states, boost and bridge controls, help and pause visible, direct launch via '+target)
}finally{await b.close()}
