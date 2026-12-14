import * as T from 'three';
import {PI,point,clamp,mix,smooth,cos,sin,yaw,slope,split,surface,isAir,HOP} from './race.js';
import {V,group} from './art.js';
import {orbitControl} from './orbit.js';
import {makeCar} from './car.js';
import {makeSky,SUN} from './sky.js';
import {makeRoad} from './road.js';
import {loadStone} from './wet.js';
import {loadLighting,bakeStation} from './reflection.js';
import {makeWorld,loadForest} from './world.js';
import {atmosphere} from './air.js';
import {makeEffects} from './effects.js';

export async function makeView(el){
  const small=matchMedia('(pointer:coarse)').matches;
  const renderer=new T.WebGLRenderer({canvas:el,alpha:false,antialias:true,powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  const [lighting]=await Promise.all([loadLighting(),loadStone(),loadForest()]);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.13,860);
  scene.fog=new T.FogExp2(0xadc9bc,.0096);
  scene.environment=lighting.fallback;scene.environmentIntensity=.51;
  const hemi=new T.HemisphereLight(0xd8ecff,0xd4ae84,1.03);
  const sun=new T.DirectionalLight(0xffdda7,3.89);
  const rim=new T.DirectionalLight(0xffebcd,.66);rim.position.set(.68,.52,1);
  for(let light of [hemi,sun,rim]){light.layers.enable(2);scene.add(light)}
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(small?1024:2048);
  sun.shadow.normalBias=.021;sun.shadow.bias=-.00019;sun.shadow.radius=1.666;
  const span=small?44:52;
  Object.assign(sun.shadow.camera,{top:span*.5,bottom:-span*.5,left:-span*.5,right:span*.5,near:.5,far:185});
  sun.shadow.camera.updateProjectionMatrix();scene.add(sun.target);
  const sky=makeSky(scene),road=makeRoad(scene,small),world=makeWorld(scene,small),car=await makeCar(lighting,small);
  const layer=group(scene),fx=makeEffects(layer,small),air=atmosphere(layer,sun,small);
  scene.add(car.root,car.contact);
  const hidden=[road.deck,car.contact,layer,...(car.flames?.heats||[])];
  let w,h,aspect,renderScale=1,prevT=0;
  const resize=()=>{
    w=innerWidth;h=innerHeight;aspect=w/h;
    const scale=Math.min(devicePixelRatio,small?1.64:1.6,Math.sqrt((small?968000:2730000)/(w*h)))*renderScale;
    renderer.setPixelRatio(scale);renderer.setSize(w,h,false);
    camera.aspect=aspect;camera.updateProjectionMatrix()
  };
  resize();
  const inspect=orbitControl(el);
  const xSun=V().crossVectors(V(0,1,0),SUN).normalize(),ySun=V().crossVectors(SUN,xSun).normalize();
  const valley=new T.Color(0xa9ccc9),dusk=new T.Color(0xf1d2a2);
  function daylight(s,menu=false,upper=false){
    const q=point(s+(menu?1:10),0,1.1,upper),p=V().copy(q);
    const unit=span/sun.shadow.mapSize.x;
    for(const axis of [xSun,ySun]){
      const n=p.dot(axis);p.addScaledVector(axis,Math.round(n/unit)*unit-n)
    }
    sun.target.position.copy(p);sun.position.copy(p).addScaledVector(SUN,94);
    const open=smooth(12,54,s),canyon=smooth(426,493,s),bridge=smooth(861,931,s)*(1-smooth(1063,1184,s));
    const curtain=Math.exp(-((s-446)**2)/66),gold=smooth(951,1170,s);
    scene.fog.density=.0096-.004*canyon-.00257*bridge+.011*curtain;
    scene.fog.color.setHex(0xadc9bc).lerp(valley,canyon).lerp(dusk,gold*.67);
    hemi.intensity=mix(.76,1.22,open)+.14*canyon;
    renderer.toneMappingExposure=mix(1.02,1.10,open)-.08*canyon+.081*curtain;
    rim.intensity=menu?1.28:.62+.21*bridge;
    sun.intensity=mix(3.02,5.08,open)-.67*canyon+gold*.35
  }
  function frame(g,t){
    if(innerWidth!==w||innerHeight!==h)resize();
    const mobile=aspect<.97,ready=g.mode==='ready',s=ready?64:g.d,x=ready?0:g.x;
    const upper=!ready&&g.upper,flyover=upper?smooth(949,981,s)*(1-smooth(1014,1052,s)):0;
    // A late confirmation can arrive when the two headings already differ.
    // Blend the chase framing from its old world-space pose as steering takes over.
    const turnIn=upper&&g.choiceAt>=0?smooth(g.choiceAt,g.choiceAt+10,s):1;
    const heading=d=>turnIn<1?mix(yaw(d,false),yaw(d,true),turnIn):yaw(d,upper);
    const carPos=V().copy(point(s,x,.012,upper)),a=heading(s);
    let pitch=slope(s,upper),rot=ready?-.018:g.angle;
    if(upper&&s>956&&s<1048){
      const tilt=.35-.62*smooth(958,1042,s);
      pitch=mix(pitch,tilt,smooth(956,959,s)*(1-smooth(1037,1047,s)))
    }
    const hop=g.hop,arc=hop/HOP.peak;
    car.contact.position.copy(carPos);
    car.contact.rotation.set(pitch,-a-rot,0,'YXZ');
    if(hop>0){
      carPos.y+=hop;
      pitch+=.226*sin(2*PI*clamp((s-g.hopStart)/HOP.span))
    }
    const wrecked=g.mode==='crash'||g.mode==='dead';
    if(wrecked){
      carPos.y-=Math.min(1,g.crash)**2*12;rot+=g.crash*2;pitch-=g.crash*2.7
    }
    car.root.position.copy(carPos);car.root.rotation.set(pitch,-a-rot,0,'YXZ');
    car.update(g,t);
    lighting.sync(s,t,carPos,upper);
    const chase=V(),look=V();
    camera.clearViewOffset();
    const orbit=inspect(ready,t,.671+.24*sin(.325*t-.63),(mobile?1.96:1.39)+.17*sin(.51*t));
    if(ready){
      const {weight:k,heading:spin,tilt}=orbit;
      const idleDist=(mobile?8.12:7.36*Math.max(1,1.59/aspect))+.23*cos(.48*t);
      const dist=mix(idleDist,5.79,k);
      chase.set(carPos.x+dist*sin(spin),carPos.y+tilt,carPos.z+dist*cos(spin));
      look.copy(carPos);look.y+=mix(mobile?.92:.994,.816,k);
      const idleFov=mobile?2*Math.atan(2.855/(idleDist*aspect))*180/PI:37.4;
      const orbitFov=2*Math.atan((mobile?3.21:3.81)/(5.79*Math.min(aspect,1.82)))*180/PI;
      camera.fov=mix(idleFov,orbitFov,k);
      camera.setViewOffset(w,h,(1-k)*-w*(mobile?.057:.185),(1-k)*-h*(mobile?.055:.108),w,h)
    }else{
      const first=s<42&&g.charge!==0&&!wrecked;
      const intro=1-smooth(1,67,s),burst=g.boost?smooth(0,.2,g.boostDuration-g.boost)*smooth(0,.45,g.boost):0;
      const reveal=smooth(865,914,s)*(1-smooth(934,962,s));
      const slide=g.driftDir*g.drift,pan=upper?smooth(953,984,s)*(1-smooth(995,1037,s)):0;
      const back=(mobile?10.47:7.73)+arc*1.43+burst*.18+reveal*1.51+flyover*4.87+g.drift*.62;
      const pos=point(s,x*(mobile?.83:.64)+intro*(mobile?1.12:2.38)-slide*(mobile?.95:1.48),0,upper);
      const rear=mix(a,heading(s+6),.31)-pan*(mobile?.16:.337);
      if(turnIn<1)pos.x+=(1-turnIn)*(1-(mobile?.83:.64))*(split(s,false)-split(s,true));
      chase.copy(pos);chase.z+=cos(rear)*back;chase.x-=sin(rear)*back;
      chase.y+=(mobile?4.47:3.28)-intro*1.13+hop*.72+reveal*3.43+flyover*3.94;
      look.copy(point(s+9.4,x*.47,0,upper));
      if(turnIn<1){
        const oldX=x+split(s,true)-split(s,false);
        look.x=mix(point(s+9.4,oldX*.47,0,false).x,look.x,turnIn)
      }
      look.y=pos.y+(mobile?.90:.88)+.68*clamp(look.y-pos.y,-2.06,1.2)-intro*.44+hop*.51-flyover*.82;
      chase.y-=clamp((surface(s+3,upper)-surface(s-4,upper))/7,-.2,.18)*3.46*(1-flyover);
      if(s>937&&s<1100)chase.y=Math.max(chase.y,surface(s-back,upper)+2.59);
      if(upper&&s>1020&&s<1059)chase.y-=smooth(1020,1042,s)*(1-smooth(1042,1059,s))*1.23;
      chase.x+=sin(t*99)*g.shake*.29;chase.y+=sin(t*71)*g.shake*.23;
      camera.fov=(mobile?68:54)+clamp((g.v-24)/12,-.5,1)*4.4+burst*4.15-intro*5+arc*3.7+flyover*4.84;
      if(aspect>2)camera.fov-=5;
      if(first){
        const fly=smooth(0,46,s),side=.76+3.29*(1-fly);
        const dolly=(mobile?9.02:5.665)+fly*2.27;
        chase.copy(point(s+dolly,clamp(x*.67+side*(mobile?.45:1),-4.72,4.72),.864+fly*1.591));
        look.copy(point(s-.83,x*.809,1.129+fly*.39));
        camera.fov=mobile?66.9:41.61+fly*6.87
      }
    }
    camera.position.copy(chase);camera.lookAt(look);
    camera.rotateZ(sin(t*54)*g.shake*.011-.027*g.angle-.038*g.driftDir*g.drift+.053*flyover);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(!ready&&(s>=42||g.charge===0)&&g.mode==='run'&&!mobile){
      const rearX=V(-1.15,.04,2.41).applyQuaternion(car.root.quaternion).add(carPos).project(camera);
      const rearY=V(1.15,.04,2.41).applyQuaternion(car.root.quaternion).add(carPos).project(camera);
      const excess=-.747-Math.min(rearX.y,rearY.y);
      if(excess>0)camera.setViewOffset(w,h,0,h*excess*.5,w,h)
    }
    daylight(s,ready,upper);air(s,renderScale);
    sky(camera,t);road.draw(g,t,s);world(g,t,s,camera);fx(g,t,s,car.root,camera,Math.min(.06,Math.max(0,t-prevT)));
    road.wet.refresh(renderer,scene,camera,hidden,g,t,s,renderScale);
    prevT=t;
    renderer.render(scene,camera)
  }
  return {frame,renderer,scene,camera,car,resize,
    prewarm(g){
      g.mode='run';g.d=54;g.boost=1;g.charge=0;g.v=30;frame(g,.041);
      g.d=61;frame(g,.073);
      g.d=93;g.hop=2.89;g.boost=0;frame(g,.093);
      g.d=117;g.hop=0;g.land=.55;frame(g,.12);
      g.d=12;g.charge=100;g.boost=0;frame(g,.13);
      g.d=293;g.drift=.95;g.driftDir=-1;g.land=0;frame(g,.15);g.d=296;frame(g,.16);
      g.d=446;g.drift=0;frame(g,.17);
      g.d=914;g.upper=true;frame(g,.18);
      g.d=1003;frame(g,.19);
      g.reset()
    },setQuality(q){renderScale=q;resize()},
    capture(d,upper=false){
      const state={mode:'ready',d,upper,threat:175,crash:0},anchor=V().copy(point(d,0,1.31,upper));
      car.root.visible=car.contact.visible=layer.visible=false;
      daylight(d,false,upper);camera.position.copy(anchor);
      sky(camera,.318);road.draw(state,.318,d);road.wet.unreflect();world(state,.318,d);
      const image=bakeStation(renderer,scene,anchor);
      car.root.visible=car.contact.visible=layer.visible=true;
      return image
    },
    stats(){const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');return {gpu:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'',res:[el.width,el.height],...renderer.info.render,mem:renderer.info.memory}}}
}
