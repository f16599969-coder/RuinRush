import {clamp,PI,smooth,mix} from './race.js';

// Keep the idle camera intact until a driver actually drags. The return always turns
// through the shorter arc, even if the pointer has made several complete revolutions.
export function orbitControl(canvas){
  let active=null,drag=false,lift=0,turn=0,blend=0,last=0,releaseAt=-1,heading=0,tilt=1.86;
  const state=document.body;
  function toggle(on){if(state.classList.contains('inspecting')!==on)state.classList.toggle('inspecting',on)}
  canvas.addEventListener('pointerdown',e=>{
    if(state.dataset.mode!=='ready'||!e.isPrimary||e.button!==0||active!==null)return;
    active={id:e.pointerId,x:e.clientX,y:e.clientY,heading,tilt};
    canvas.setPointerCapture(e.pointerId)
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==active?.id)return;
    const x=e.clientX-active.x,y=e.clientY-active.y;
    if(!drag&&x*x+y*y<25)return;
    drag=true;toggle(true);
    turn=active.heading-x*2*PI/Math.min(innerWidth*.94,innerHeight*1.36);
    lift=clamp(active.tilt+y*6/innerHeight,.89,4.48)
  });
  function end(e){
    if(e.pointerId!==active?.id)return;
    releaseAt=drag?last+1.65:-1;active=null;drag=false
  }
  for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,end);
  window.addEventListener('blur',()=>{active=null;drag=false;releaseAt=-1});
  return function orbit(ready,t,spin,elev){
    const dt=clamp(t-last,0,.08);last=t;
    if(!ready){active=null;drag=false;releaseAt=-1;blend=0}
    const show=ready&&(drag||t<releaseAt);
    if(!show&&blend>0)turn=spin+Math.atan2(Math.sin(turn-spin),Math.cos(turn-spin));
    blend=clamp(blend+dt*(show?4.35:-1.74));
    const weight=smooth(0,1,blend);
    heading=mix(spin,turn,weight);tilt=mix(elev,lift,weight);
    toggle(show||weight>.16);
    return {weight,heading,tilt}
  }
}
