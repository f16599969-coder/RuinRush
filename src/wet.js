import * as T from 'three';
import {V} from './art.js';
import {point,slope,smooth,isAir,yaw,bend} from './race.js';
import base from '../assets/Diffuse.webp';
import detail from '../assets/nor_gl.webp';
import arm from '../assets/arm.webp';
import relief from '../assets/Displacement.webp';

const loader=new T.TextureLoader();
let maps;
export async function loadStone(){
  maps=await Promise.all([base,detail,arm,relief].map(src=>loader.loadAsync(src)));
  for(let tex of maps){
    tex.anisotropy=4;tex.wrapS=tex.wrapT=T.RepeatWrapping
  }
  maps[0].colorSpace=T.SRGBColorSpace;
}

// The road's tangent plane follows the car rather than the distant horizon. Only the
// nearest stones use the live image. The normal map breaks up the reflection at every joint.
export function wetStone(small){
  const mirror=new T.PerspectiveCamera(),proj=new T.Matrix4(),clip=new T.Plane(),plane=new T.Vector4();
  const rt=new T.WebGLRenderTarget(512,288,{depthBuffer:true,generateMipmaps:false});
  const mat=new T.MeshStandardMaterial({map:maps[0],normalMap:maps[1],roughness:.67,metalness:0,side:T.DoubleSide,vertexColors:true,envMapIntensity:.12});
  mat.normalScale.setScalar(.66);
  const u={
    mtx:{value:proj},mirrorMap:{value:rt.texture},aoWet:{value:maps[2]},depthRock:{value:maps[3]},
    tirePose:{value:new T.Vector4()},uFrame:{value:new T.Vector4()},uBoost:{value:new T.Vector3()},uRef:{value:0},uTime:{value:0}
  };
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u);
    s.vertexShader='varying vec2 trackCoord;varying vec3 roadP; varying vec4 wetCoord;uniform mat4 mtx;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      trackCoord=uv;roadP=(modelMatrix*vec4(transformed,1.)).xyz;
      wetCoord=mtx*vec4(roadP,1.);`);
    s.fragmentShader=`
    varying vec2 trackCoord;varying vec3 roadP;varying vec4 wetCoord;uniform vec4 tirePose;
    uniform vec4 uFrame;uniform vec3 uBoost;
    uniform sampler2D mirrorMap,aoWet,depthRock;uniform float uRef,uTime;
    float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    `+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 pos=vec2(trackCoord.x,-trackCoord.y),st=pos*vec2(.187,-.187);
    vec2 delta=roadP.xz-tirePose.xy;
    vec2 localXZ=vec2(dot(delta,tirePose.zw),dot(delta,vec2(-tirePose.w,tirePose.z)));
    float macro=noise(pos*.316)+.39*noise(pos*1.124)+.148*noise(pos*3.77);
    vec2 uvP=st+vec2(.122,.47)+vec2(.07,-.05)*noise(pos*.24);
    vec3 arm=texture2D(aoWet,uvP).rgb;
    vec3 rock=texture2D(map,uvP).rgb;
    float h=texture2D(depthRock,uvP).r;
    float stoneNoise=texture2D(depthRock,st*3.25).r;
    float mask=1.-smoothstep(.46,.78,macro*.72+h*.36+stoneNoise*.09);
    float curb=smoothstep(5.8,5.89,abs(pos.x));
    float pool=smoothstep(.43,.83,mask)*(1.-curb);
    float rain=clamp(pool*.84+.16+(1.-arm.g)*.15,0.,1.);
    float moss=smoothstep(3.62,5.68,abs(pos.x)+macro*.78+stoneNoise*.57)*(1.-curb);
    rock=mix(rock,vec3(dot(rock,vec3(.30,.58,.12))),.44);
    rock=mix(rock,rock*vec3(.45,.71,.27),moss*clamp(.49+macro*.5,0.,1.));
    diffuseColor.rgb*=rock*mix(vec3(1.86,1.9,2.),vec3(.81,.83,.86),rain)*mix(.51,1.03,arm.r);
    float lane=abs(abs(pos.x)-1.80);
    float brk=abs(fract(pos.y*.234)-.5);
    float paint=(1.-smoothstep(.029,.074,lane))*(1.-smoothstep(.201,.238,brk));
    paint=max(paint,1.-smoothstep(.038,.073,abs(abs(pos.x)-5.43)));
    float chips=smoothstep(.13,.68,stoneNoise+arm.r*.35+h*.25-.26);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.54,.246)*(.17+.72*h),paint*chips*.89);
    float treadDist=abs(abs(mod(pos.x+1.8,3.6)-1.8)-.93);
    float tracks=(1.-smoothstep(.08,.33,treadDist))*(1.-curb);
    diffuseColor.rgb*=1.-tracks*.122;
    float ahead=-localXZ.y;
    float under=1.-smoothstep(.0,1.0,length(vec2(localXZ.x*.55,ahead*.326)));
    diffuseColor.rgb*=1.-under*.76*(1.-uFrame.w);
    `).replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=mix(clamp(.36+.51*arm.g,.47,.92),.094,rain);
    `).replace('#include <normal_fragment_maps>',`
    vec2 detailN=texture2D(normalMap,uvP).xy*2.-1.;
    vec2 ripple=texture2D(normalMap,st*.62+vec2(0.,uTime*.0091)).xy-.5;
    vec2 slopes=detailN*(.57-.55*pool)+ripple*.09;
    normal=normalize(tbn*normalize(vec3(slopes,1.)));
    `).replace('#include <opaque_fragment>',`
    vec3 viewDir=normalize(vViewPosition);
    float nv=clamp(dot(normal,viewDir),0.,1.);
    float fresnel=.095+.72*pow(1.-nv,3.);
    vec2 refl=wetCoord.xy/max(.01,wetCoord.w)*.5+.5;
    vec2 edge=smoothstep(vec2(0.),vec2(.06),refl)*(1.-smoothstep(vec2(.94),vec2(1.),refl));
    float nearPlane=1.-smoothstep(8.,26.,abs(ahead));
    vec2 offset=slopes*vec2(.037,.061);
    vec3 river=texture2D(mirrorMap,clamp(refl+offset,.001,.999)).rgb;
    float weight=clamp((fresnel+.226*pool)*(.52+.61*rain),0.,.805)*edge.x*edge.y*nearPlane*uRef;
    outgoingLight=mix(outgoingLight,river,weight);
    float along=-(ahead+2.37);
    float width=abs(abs(localXZ.x)-.685);
    float stripe=exp(-width*width*8.6-abs(along-.55)*1.06)*smoothstep(-.7,.0,along);
    float wash=exp(-width*width*3.1-abs(along)*1.52);
    vec3 flare=mix(vec3(.044,.42,1.),vec3(1.,.24,.012),uBoost.y);
    outgoingLight+=flare*(stripe*.71+wash*.31)*uBoost.x*mix(.36,1.,rain)*(1.-uFrame.w);
    outgoingLight+=vec3(1.,.024,.007)*wash*(.066+.37*uBoost.z)*(1.-uFrame.w);
    #include <opaque_fragment>
    `)
  };
  let count=0;
  function refresh(renderer,scene,camera,hide,g,t,s,quality){
    const age=(g.boostDuration||1.5)-g.boost;
    const car=point(s,g.x,0,g.upper),angle=yaw(s,g.upper)+g.angle;
    u.tirePose.value.set(car.x,car.z,Math.cos(angle),Math.sin(angle));
    u.uFrame.value.set(g.x,s,0,isAir(g)?1:smooth(0,1.18,g.hop));
    u.uBoost.value.set(g.boost>0?Math.min(1,g.boost*6):0,1-smooth(.06,.22,age),g.brake);
    u.uTime.value=t;
    const envTiny=quality<.75,ratio=camera.aspect;
    const dim=envTiny?272:small?388:720;
    const width=Math.round(dim*Math.min(1,ratio)),height=Math.round(dim*Math.min(1,1/ratio));
    const resized=rt.width!==width||rt.height!==height;
    if(resized)rt.setSize(width,height);
    if(!resized&&((g.mode==='ready'&&!document.body.classList.contains('inspecting'))||envTiny)&&count++%2&&u.uRef.value)return;
    const anchor=V().copy(point(s,0,0,g.upper)),k=slope(s,g.upper);
    if(isAir(g)){u.uRef.value=0;return}
    const n=V(-Math.sin(bend(s))*Math.sin(k),Math.cos(k),Math.cos(bend(s))*Math.sin(k));
    const virtual=p=>p.sub(anchor).reflect(n).add(anchor);
    mirror.position.copy(virtual(camera.position.clone()));
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(n);
    mirror.lookAt(virtual(camera.getWorldDirection(V()).add(camera.position)));
    mirror.updateMatrixWorld();
    const m=mirror.projectionMatrix.copy(camera.projectionMatrix),e=m.elements;
    e[8]*=-1;
    proj.multiplyMatrices(m,mirror.matrixWorldInverse);
    // Oblique near clip plane keeps all geometry below the reflection out of view.
    clip.setFromNormalAndCoplanarPoint(n,anchor).applyMatrix4(mirror.matrixWorldInverse);
    plane.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const v=new T.Vector4((Math.sign(plane.x)+e[8])/e[0],(Math.sign(plane.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    plane.multiplyScalar(2/plane.dot(v));
    e[2]=plane.x;e[6]=plane.y;e[10]=plane.z+1;e[14]=plane.w;
    mirror.projectionMatrixInverse.copy(m).invert();
    mirror.userData.reflection=true;
    const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate;
    const vis=hide.map(o=>o.visible);
    hide.forEach(o=>o.visible=false);
    renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(rt);
    if(small||envTiny)mirror.layers.set(2);else mirror.layers.set(0);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=shadow;
    hide.forEach((o,j)=>o.visible=vis[j]);u.uRef.value=envTiny?.55:1;
  }
  return {mat,refresh,unreflect(){u.uRef.value=0}}
}
