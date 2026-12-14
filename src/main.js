import {Race} from './race.js';
import {makeView} from './view.js';
import {makeUI} from './ui.js';
import {makeSound} from './sound.js';
async function init(){
  const audio=makeSound();
  const g=new Race((event,data)=>audio.event(event,data));
  const view=await makeView(document.getElementById('world')),ui=makeUI(g,audio);
  let t=0,prev=0,lastMode='',frames=0,lastTime=0,renderScale=1,low=0,samples=[];
  let manual=location.hash==='#qa';
  function draw(force=false){
    view.frame(g,t);ui.draw(force);audio.update(g)
  }
  function step(dt,force=false){
    if(g.mode!=='paused'&&g.mode!=='dead'&&g.mode!=='win')t+=dt;
    g.tick(dt);draw(force)
  }
  function loop(now){
    if(manual)return;
    requestAnimationFrame(loop);
    if(document.hidden){prev=0;return}
    const elapsed=prev?Math.max(0,(now-prev)/1000):0;
    if(elapsed>0&&elapsed<(g.mode==='ready'?.031:1/130))return;
    prev=now;
    if((g.mode==='paused'||g.mode==='dead'||g.mode==='win')&&g.mode===lastMode)return;
    if(g.mode==='run'&&elapsed>0){
      samples.push(elapsed);frames++;
      if(now-lastTime>1200){
        let fps=frames*1000/(now-lastTime);
        if(fps<36&&g.time>1)low++;else low=0;
        if(low>=2&&renderScale>.63){renderScale=Math.max(.62,renderScale-.13);view.setQuality(renderScale);low=0}
        lastTime=now;frames=0
      }
      if(location.hash!=='#test'&&samples.length>300)samples.shift()
    }else{frames=0;lastTime=now}
    step(Math.min(.105,elapsed));lastMode=g.mode
  }
  window.addEventListener('resize',()=>{view.resize();draw(true)});
  function snap(s=-1,opt={},time=1.5){
    g.reset();t=time;
    if(s>=0)Object.assign(g,{mode:'run',d:s,time:s/27,v:29,odometer:s});
    Object.assign(g,opt);draw(true);return view.stats()
  }
  // Warm shader variants once, without advancing the visible run or sending audio events.
  view.prewarm(g);
  draw(true);
  document.getElementById('loading').hidden=true;
  if(manual||location.hash==='#test'){
    window.qa={makeSound,Race,snap,g,race:g,view,audio,ui,draw:()=>draw(true),step,samples,
      status(){return {d:g.d,time:g.time,lane:g.lane,x:g.x,threat:g.threat,mode:g.mode,upper:g.upper,leftArmed:g.leftArmed,perfect:g.perfect,charge:g.charge,bridgeCharge:g.bridgeCharge,boost:g.boost,boostKind:g.boostKind,score:g.score,hop:g.hop,jumps:g.hopCount,cleared:g.cleared,bullseyes:g.bullseyes,hits:g.hits,drifts:g.drifts,why:g.why,stage:g.stage}}
    }
  }
  if(!manual)requestAnimationFrame(loop)
}
init().catch(e=>{
  document.querySelector('#loading span').textContent='无法启动三维画面，请使用支持 WebGL 2 的新版浏览器并开启硬件加速。';
  throw e
})
