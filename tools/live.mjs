import fs from 'node:fs';
import {launch,url,watch} from './browser.mjs';
import {script} from './drive.mjs';
import {FINISH,stages} from '../src/race.js';
fs.mkdirSync('qa',{recursive:true});
const b=await launch();
try{
 const mobile=process.argv.includes('phone'),high=!process.argv.includes('low')&&!process.argv.includes('normal'),page=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1600,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
 const errors=watch(page,process.env.CHECK_URL),cdp=await page.context().newCDPSession(page);
 const mark=(mobile?'touch':'keyboard')+'-'+(high?'leap':'road');
 await page.goto((process.env.CHECK_URL||url)+'#test');await page.waitForFunction(()=>window.qa!=null);
 await page.waitForFunction(()=>qa.view.stats().frame>=7);
 const profile=process.env.PROFILE,trace=[];
 if(profile){
   cdp.on('Tracing.dataCollected',({value})=>{for(const z of value)if(z.dur>5000||z.name==='TimeStamp')trace.push([Math.round(z.ts/1000),Math.round(z.dur/1000)||0,z.pid,z.tid,z.name,z.args?.data?.message||''])});
   await cdp.send('Tracing.start',{categories:'devtools.timeline,v8,blink.user_timing,gpu,disabled-by-default-v8.gc'});
   await page.evaluate(finish=>{let m=0;function mark(){const d=Math.floor(qa.g.d);if(d>m){m=d;console.timeStamp('checkpoint '+d)}if(m<finish&&qa.g.mode!=='dead')requestAnimationFrame(mark)}requestAnimationFrame(mark)},FINISH)
 }
 const start=Date.now();
 if(mobile)await page.tap('#start');else await page.keyboard.press('Enter');
 await page.evaluate(()=>{
   let {audio,g}=window.qa,an=audio.ctx.createAnalyser();
   an.fftSize=1024;
   audio.output.connect(an);
   let a=new Float32Array(an.fftSize);
   let start=performance.now(),prev=start;
   let r=window.telemetry={times:[],peak:0,rms:[],slow:[],modes:[],segments:[],burns:[],audioReady:false};
   const tick=()=>{
     let time=performance.now(),dt=time-prev;prev=time;an.getFloatTimeDomainData(a);
     let peak=0,energy=0;
     for(let x of a){peak=Math.max(peak,Math.abs(x));energy+=x*x}
     if(peak>r.peak)r.peak=peak;
     if(r.times.length%30===0)r.rms.push(Math.sqrt(energy/a.length));
     if(r.modes.at(-1)!==g.mode)r.modes.push(g.mode);
     if(!r.segments[g.stage])r.segments[g.stage]={stage:g.stage,at:Math.round(g.d),start:g.time,peak:0};
     r.segments[g.stage].peak=Math.max(r.segments[g.stage].peak,peak);
     if(g.boost>0&&!r.burns.includes(g.boostKind))r.burns.push(g.boostKind);
     if(dt>48)r.slow.push([Math.round(g.d),Math.round(dt)]);
     r.times.push(dt);
     if(g.mode==='run'||g.mode==='crash')requestAnimationFrame(tick);
     else{r.audioReady=audio.ready;r.done=true}
   };requestAnimationFrame(tick)
 });
 const events=[];
 for(let [d,k] of script(high)){
   await page.waitForFunction(d=>qa.g.d>=d||qa.g.mode!=='run',d,{timeout:30000});
   if(!await page.evaluate(()=>qa.g.mode==='run'))break;
   if(k==='nitro'){
     if(mobile)await page.tap('#charge');else await page.keyboard.press('ShiftLeft');
   }else if(mobile){
     const [dx,dy]={jump:[0,-96],up:[0,-100],left:[-110,0],right:[110,0]}[k];
     for(let [type,t] of [['touchStart',0],['touchMove',.7],['touchEnd',1]]){
       await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:t<1?[{x:198+dx*t,y:524+dy*t,id:1}]:[]})
     }
   }else await page.keyboard.press(k==='jump'?'Space':'Arrow'+k[0].toUpperCase()+k.slice(1));
   events.push({request:[d,k],...await page.evaluate(()=>({...qa.status(),bridgeCharge:qa.g.bridgeCharge,boostKind:qa.g.boostKind}))})
 }
 await page.waitForFunction(()=>window.telemetry?.done,null,{timeout:29000});
 if(profile){
   await new Promise(resolve=>{cdp.on('Tracing.tracingComplete',resolve);cdp.send('Tracing.end')});
   fs.writeFileSync('qa/trace-'+mark+'.json',JSON.stringify(trace.sort((a,b)=>a[0]-b[0])))
 }
 const out=await page.evaluate(()=>({result:{...qa.status(),bridgeCharge:qa.g.bridgeCharge},stats:qa.view.stats(),r:telemetry,frameIntervals:qa.samples.slice()}));
 await page.screenshot({path:'qa/'+mark+'.jpg',quality:95});
 let {r,result,stats}=out;
 let ts=out.frameIntervals.map(v=>v*1000).sort((a,b)=>a-b);
 const report={device:mark,seconds:(Date.now()-start)/1000,stats,result,errors,measuredFrames:ts.length,
 fps:1000*ts.length/ts.reduce((x,y)=>x+y,0),p95ms:ts[Math.floor(ts.length*.95)],maxms:ts.at(-1),slow:r.slow,burns:r.burns,segments:r.segments,audio:{decoded:r.audioReady,peak:r.peak,rms:Math.max(...r.rms),blocks:r.rms.length},events};
 fs.writeFileSync('qa/'+mark+'.json',JSON.stringify(report,null,2));delete report.events;console.log(JSON.stringify(report));
 const expected=high?['nitro','drift','bridge','land']:['drift'];
 const armed=events.find(e=>e.request[0]===890),fork=events.find(e=>e.request[0]===905);
 if(high&&(!armed?.leftArmed||armed.upper||!fork?.upper||fork.jumps!==3||fork.bridgeCharge!==0))
    throw Error('Left and jump sequence failed, review qa/'+mark+'.json');
 if(errors.length||result.mode!=='win'||result.d!==FINISH||result.hits||result.upper!==high||
    result.cleared!==4||result.jumps!==4||result.drifts!==4||result.perfect!==4||
    result.charge!==(high?0:100)||result.bridgeCharge!==(high?0:100)||result.time<35||result.time>50||
    expected.some(kind=>!r.burns.includes(kind))||stages.some((_,i)=>!(r.segments[i]?.peak>.01))||
    !r.audioReady||r.peak<.04||r.peak>=1)throw Error('Live verification failed, review qa/'+mark+'.json');
}finally{await b.close()}
