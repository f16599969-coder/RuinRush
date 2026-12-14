import * as T from 'three';
import {V,tex,bright} from './art.js';
import {sin,random,smooth,clamp,isAir} from './race.js';

// Short-lived spray sheets lift off the two tyre contact patches. Droplet trajectories
// retain part of the car velocity; old droplets continue falling after take-off.
export function makeSpray(scene,small){
  const r=random(1723),total=small?290:650;
  const spray=tex(256,256,(g,w,h)=>{
    for(let i=0;i<6500;i++){
      const x=r()*2-1,y=r(),d=1-x*x-y*y;
      if(d<0)continue;
      let a=(.1+.73*r())*(1-Math.abs(x))*(1-y*.84),k=.32+r()*1.87;
      g.fillStyle='rgba(234,247,255,'+a+')';g.beginPath();
      g.ellipse(w*.5+x*w*(.18+.24*y),h*(1-y),k*.46,k*2.1,x*.65,0,Math.PI*2);g.fill()
    }
  });
  const mist=new T.InstancedMesh(new T.PlaneGeometry(),bright(0xc3deee,{map:spray,transparent:true,opacity:.252,depthWrite:false}),62);
  const droplets=new T.InstancedMesh(new T.PlaneGeometry(),bright(0xe4f7ff,{transparent:true,depthWrite:false,opacity:.69}),total);
  const dropletsPool=[],dummy=new T.Object3D();
  for(const m of [droplets,mist]){m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.renderOrder=3;scene.add(m)}
  let distance=0,last=0,land=0;
  function sprayDrop(car,k,speed,energy,foam=false){
    const pos=V(k*(.933+r()*.178),.052+(foam?0:r()*.15),1.742+r()*.34).applyQuaternion(car.quaternion).add(car.position);
    dropletsPool.push({p:pos,side:k,age:0,foam,life:(foam?.264:.13+r()*.22)*(.79+.31*energy),
       vel:V(k*(1.16+r()*4.6)*energy,(.83+r()*4.88)*energy,-speed*(.23+.31*r())).applyQuaternion(car.quaternion),
       r:(.004+r()*.011)*energy})
  }
  return (g,car,camera,dt)=>{
    const s=g.d;
    if(s<last||s>last+6||g.mode!=='run'){dropletsPool.length=0;distance=0;land=0}
    const touchdown=g.land>land&&s>last;
    land=g.land;
    if(g.mode==='run'&&s>=last&&s-last<6&&g.hop<.012&&!isAir(g)){
      const puddle=.49+.105*sin(s*.61)+.084*sin(s*.95)+.26*smooth(.01,1,g.boost)+.29*clamp(g.land*2);
      const e=touchdown?(g.upper?1.72:1.4):puddle+.446*g.drift;
      distance+=s-last;
      const rate=(small?.89:.54)*(1-.4*g.drift);
      while(distance>=rate){
        distance-=rate;
        for(const k of [-1,1]){
          sprayDrop(car,k,g.v,e,true);
          for(let i=0;i<(small?8:13);i++)sprayDrop(car,k,g.v,e)
        }
      }
      if(touchdown)for(let i=0;i<(small?104:210);i++)sprayDrop(car,i%2?-1:1,g.v,1.22,i%19===0);
    }
    last=s;mist.count=droplets.count=0;
    for(let i=dropletsPool.length-1;i>=0;i--){
      const a=dropletsPool[i];a.age+=dt;
      const t=a.age,p=t/a.life,foam=a.foam,shape=foam?mist:droplets;
      if(p>=1||t*a.vel.y-t*t*8.1<-.1){dropletsPool.splice(i,1);continue}
      if(shape.count>=shape.instanceMatrix.count)continue;
      dummy.position.copy(a.p).addScaledVector(a.vel,t);
      dummy.position.y-=t*t*8.1;
      dummy.quaternion.copy(camera.quaternion);
      if(foam){
        const r=a.r*58;
        dummy.position.y+=r*.5;
        dummy.scale.set((.27+r*1.26+p*.75)*(1.-p),(.53+r+p*.87)*(1.-p),1);
        dummy.rotateZ(-a.side*.52)
      }else{
        const b=a.r*(1-p*.8);
        dummy.rotateZ(-a.side*(.49+p*1.43));
        dummy.scale.set(b,b*(2.3+.37*a.vel.length()),1);
      }
      dummy.updateMatrix();shape.setMatrixAt(shape.count++,dummy.matrix)
    }
    for(const m of [mist,droplets]){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true}
  }
}
