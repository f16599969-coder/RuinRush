import {tireMarks} from './tracks.js';
import {fallenStone} from './weather.js';
import {makeSpray} from './splash.js';
import * as T from 'three';
import {V,tex,bright,group,mesh,haloMap,glow,Shape,flat,panel,box,color,lump,mat} from './art.js';
import {PI,cos,sin,random,point,yaw,isAir,clamp,mix,smooth,surface,ground,bend,HOP} from './race.js';
// Fragments use local UVs so their weathered surfaces rotate with the masonry.
function fragments(count){
  const geo=new T.IcosahedronGeometry(.75,1),p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const edge=.91+.138*sin(x*9.71+y*6.9+z*3.7);
    p.setXYZ(i,edge*x*1.12,edge*clamp(y-.17*x,-.54,.46),edge*(z+.13*y))
  }
  geo.computeVertexNormals();
  const part=new T.InstancedMesh(geo,fallenStone(),count);
  part.receiveShadow=true;part.castShadow=true;
  return part
}
// Instanced flecks, collapsing wall chunks and kicked-up dust all use world-space motion.
function spray(scene,small){
  let rng=random(9276),dummy=new T.Object3D(),pool=[],last=-1,clock=0;
  const gravel=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),190);
  const stones=fragments(102);
  const powder=new T.InstancedMesh(new T.PlaneGeometry(1,1),bright(0xffedce,{map:haloMap,transparent:true,opacity:.42,depthWrite:false}),104);
  const tracks=tireMarks(scene);
  for(let o of [gravel,stones,powder]){
    o.frustumCulled=false;o.count=0;o.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(o)
  }
  for(let i=0;i<190;i++){
    gravel.setColorAt(i,color([0x725643,0xaa9263,0xe5ba67,0x504035][i%4]));
    if(i<102)stones.setColorAt(i,color([0xd4c8a6,0xffebc1,0xeddfbd,0xbeb6a5][i%4]))
  }

  function puff(pos,side,r=.64){
    pool.push({p:pos,side,age:0,life:.29+rng()*.25,dx:side*(.39+rng()*1.7),dy:rng()*2.5+.68,dz:3.7+rng()*1.5,r,kind:1})
  }
  function chip(pos,side,stone=false){
    pool.push({p:pos,side,age:0,life:stone?1.44:.53+rng()*.192,dx:side*(rng()*6.1+1.2),dy:rng()*5.91+1.16,
     dz:rng()*8.6-2.13,r:stone?.22+rng()*.91:.032+rng()*.087,kind:stone?2:0})
  }
  return (g,t,s,car,camera,dt)=>{
    const run=g.mode==='run'||g.mode==='crash',air=isAir(g)||g.hop>0;
    if(!run||s<last||s>last+5){pool.length=0;clock=0}
    const before=last;last=s;
    const birth=(x,y,z)=>V(x,y,z).applyQuaternion(car.quaternion).add(car.position);
    if(run&&!air&&g.mode!=='crash'){
      let spray=g.impact>.42;
      clock+=dt*(small?28:47);
      if(clock>=1){
        for(let k of [-1,1]){
          if(g.drift>.25&&rng()<.72){
            puff(birth(k*.96,.139,1.68),k,1.27+.87*g.drift)
          }
          if(spray){
            puff(birth(k*1.04,.26,1.68),k,1.13+rng()*1.28);
            chip(birth(k*1.07,.16,1.67),k)
          }
        }
        clock%=1
      }
      if(g.impact>.69&&before<s&&rng()<.59){
        for(let j=0;j<28;j++){
          let side=j%2===0?1:-1;
          let pt=birth(side*(1+rng()*.36),.126,rng()*4-2);
          chip(pt,side);if(j%3===0)puff(pt,side,1.57)
        }
      }
    }
    if(run){
      if(s<42&&rng()<dt*36){
        let k=rng()>.5?1:-1;
        let a=point(s-rng()*15-6,k*(1+rng()*5),4+rng()*6);
        chip(V().copy(a),k,true);
        puff(V().copy(a),k,2)
      }
      // Fractures progress from the ramp to the opposite pier.
      if(s>897&&s<931){
        for(let i=0;i<5;i++){
          const d=959+clamp((s-897-rng()*12)/17.83)*88;
          const p=V().copy(point(d,(rng()-.5)*10,0,true));
          p.y=ground(d)+mix(1.98,3.4,(d-959)/88)-.63;
          chip(p,i%2?-1:1,true);if(i%2===0)puff(p,i%2?-1:1,3.9+rng()*3.67)
        }
      }
      if(s>1047&&s<1053&&g.upper&&before<s){
        for(let side of [-1,1]){
          chip(birth(side*1.01,.09,1.61),side);
          if(rng()<.47)puff(birth(side*1.07,.118,1.67),side,1.23)
        }
      }
      if(before<=446&&s>446)for(let i=0;i<9;i++)puff(birth((rng()-.5)*5,rng()*1.6,-1),i%2?-1:1,1.75);
      if(g.threat<8||g.mode==='crash'){
        for(let k of [-1,1]){
          let q=birth(k*(2.21+rng()*2.83),-.31,1.39+rng()*2.29);
          if(rng()<dt*23)chip(q,k,true);
          if(rng()<dt*25)puff(q,k,1.57)
        }
      }
    }
    gravel.count=powder.count=stones.count=0;
    for(let i=pool.length-1;i>=0;i--){
      let a=pool[i];a.age+=dt;let y=a.age,f=y/a.life;
      if(f>=1){pool.splice(i,1);continue}
      let o=a.kind===1?powder:a.kind===2?stones:gravel;
      if(o.count>=o.instanceMatrix.count)continue;
      dummy.position.copy(a.p).add(V(a.dx*y,a.dy*y-(a.kind===1?0:11.6*y*y),a.dz*y));
      if(a.kind===1){dummy.quaternion.copy(camera.quaternion);dummy.scale.setScalar(a.r*(.36+1.82*sin(f*PI)))}
      else{dummy.rotation.set(y*5+a.dx,y*9,a.dz+y*3);dummy.scale.set(a.r*1.4,a.r,a.r*.89)}
      dummy.updateMatrix();o.setMatrixAt(o.count++,dummy.matrix)
    }
    tracks(g,car);
    for(let o of [gravel,stones,powder]){
      o.visible=o.count>0;if(o.visible)o.instanceMatrix.needsUpdate=true
    }
  }
}
function flock(scene){
  let wings=[],rand=random(61);
  const geo=new Shape();
  geo.tri([0,0,-.13],[.32,.094,-.13],[.61,-.042,.17],0x192f34);
  geo.tri([.61,-.042,.17],[0,0,.125],[0,0,-.13],0x203a39);
  geo.tri([0,0,-.18],[0,.088,.134],[.32,.094,-.13],0x192c32);
  const batch=new T.InstancedMesh(geo.geo(),flat,72),dummy=new T.Object3D();batch.frustumCulled=false;scene.add(batch);
  for(let i=0;i<29;i++){
    let k=i%2===0?1:-1;
    wings.push({side:k,x:k*(rand()*7.86),y:rand()*3.6,z:rand()*16,delay:rand()*1.36,scale:.73+rand()*.53})
  }
  return(s,t)=>{
    const d=s<300?142:s<730?565:1020;
    batch.visible=s>d-93&&s<d+18;if(!batch.visible)return;
    let n=0;
    for(let a of wings){
      let flight=Math.max(0,(s-d+83)*.04-a.delay);
      let rise=3.29+Math.sin(t*3+a.delay*2)*.26+flight**1.31*2.84;
      let x=a.x+a.side*flight*3.76;
      let pos=point(d+a.z+flight*3.2,x,a.y+rise);
      dummy.position.copy(pos);if(d===1020){dummy.position.x-=31;dummy.position.y-=4.1}
      for(let k of [-1,1]){
        dummy.scale.set(k*a.scale,a.scale,a.scale);
        dummy.rotation.set(-.16,-a.side*1.079,k*.878*sin(t*14+a.z),'YXZ');
        dummy.updateMatrix();batch.setMatrixAt(n++,dummy.matrix)
      }
    }
    batch.count=n;batch.instanceMatrix.needsUpdate=true
  }
}
function flecks(scene,small){
  let rng=random(319);
  let mat=new T.PointsMaterial({size:.088,vertexColors:true,map:haloMap,depthWrite:false,transparent:true,opacity:.83,blending:T.AdditiveBlending});
  let count=small?260:620,buf=new T.BufferGeometry(),arr=new Float32Array(3*count),colors=new Float32Array(3*count);
  for(let i=0;i<count;i++){
    arr[i*3]=rng()*36-18;arr[i*3+1]=rng()*19-2;arr[i*3+2]=rng()*74;
    color([0xffff6e,0xe3ed64,0xffd830,0xffdd8c][i%4]).multiplyScalar(.39+rng()*.97).toArray(colors,i*3)
  }
  let pos=new T.BufferAttribute(new Float32Array(arr.length),3);
  buf.setAttribute('position',pos);buf.setAttribute('color',new T.BufferAttribute(colors,3));
  const motes=new T.Points(buf,mat);motes.frustumCulled=false;scene.add(motes);
  return(s,t)=>{
    for(let i=0;i<arr.length;i+=3){
      let z=arr[i+2],d=s+(z-s%74+74)%74-6;
      let p=point(d,arr[i]+sin(.984*t+z),arr[i+1]+.84*cos(1.418*t+i));
      pos.setXYZ(i/3,p.x,p.y,p.z)
    }
    pos.needsUpdate=true
  }
}
function sunRays(scene){
  const shafts=tex(512,512,(g,w,h)=>{
    let r=random(74);
    for(let i=0;i<47;i++){
      let x=r()*w,d=3+r()**2*86;
      let b=g.createLinearGradient(x-d,0,x+d,0);
      b.addColorStop(0,'rgba(255,238,170,0)');b.addColorStop(.45,'rgba(255,231,148,.16)');b.addColorStop(1,'rgba(255,248,162,0)');
      g.fillStyle=b;g.fillRect(x-d,0,d*2,h)
    }
    g.globalCompositeOperation='destination-in';
    let l=g.createLinearGradient(0,0,0,h);l.addColorStop(0,'transparent');l.addColorStop(.32,'white');l.addColorStop(1,'transparent');
    g.fillStyle=l;g.fillRect(0,0,w,h)
  });
  let rays=[];
  for(let i of [45,67,82,101,126,146,162,183,213,238,254,277,304,342,367,399,433,457,474,493,541,664,732,814,878,1087,1136,1173,1207]){
    let o=panel(scene,bright(0xffefb2,{map:shafts,blending:T.AdditiveBlending,transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide}),0,0,0,5.6+(i%4)*1.48,31);
    o.position.copy(point(i,-3,6.3));o.rotation.set(-.61,-yaw(i),.68,'YXZ');
    rays.push({o,s:i})
  }
  return(s,t)=>{
    for(let item of rays){
      const f=item.s-s;
      item.o.visible=f<72&&f>-6;
      if(!item.o.visible)continue;
      item.o.material.opacity=(.357+.069*sin(.7*t+item.s))*smooth(-6,11,f)*(1-smooth(34,71,f))
    }
  }
}
function templeFall(scene){
  const rng=random(39606),dummy=new T.Object3D(),blocks=[];
  const chunks=fragments(144);
  const dust=new T.InstancedMesh(new T.PlaneGeometry(1,1),bright(0xe3cea4,{map:haloMap,transparent:true,opacity:.47,depthWrite:false}),88);
  scene.add(chunks,dust);chunks.frustumCulled=dust.frustumCulled=false;
  for(let i=0;i<144;i++){
    let d=[-11,5,22][i%3],x=rng()*11-5.5;
    blocks.push({d,x,y:8.7+rng()*.53,delay:rng()*.48-Math.abs(x)*.036,r:.27+rng()**2*1.68,spin:rng()-.5});
    chunks.setColorAt(i,color([0xf8e9bc,0xc4a569,0xfff1bf,0xbfaf93,0xeaceab,0x9a8177][Math.floor(rng()*6)]))
  }
  return (s,cam)=>{
    dust.visible=chunks.visible=s<=42;
    if(s>42)return;
    chunks.count=dust.count=0;
    for(let a of blocks){
      const t=(s-a.d-3)/21-a.delay;
      if(t<0||t>1.53)continue;
      const c=point(a.d-2*t,a.x*(1-.058*t),a.y-10.5*t*t);
      dummy.position.copy(c);
      dummy.rotation.set(t*a.x,t*a.spin*6,t*1.6);
      dummy.scale.set(a.r*1.23,a.r*.531,a.r*.89);
      dummy.updateMatrix();chunks.setMatrixAt(chunks.count++,dummy.matrix);
      if(dust.count<88&&a.r>.72){
        dummy.position.copy(point(a.d,a.x*1.02,Math.max(.59,a.y-8.49*t*t)));
        dummy.quaternion.copy(cam.quaternion);dummy.scale.setScalar(a.r+.58+t*2.83);
        dummy.updateMatrix();dust.setMatrixAt(dust.count++,dummy.matrix)
      }
    }
    chunks.instanceMatrix.needsUpdate=dust.instanceMatrix.needsUpdate=true;
  }
}
function streaks(scene){
  // Narrow screen-space shards run outwards from the vanishing point during boost.
  let sh=new Shape(),rng=random(111);
  for(let i=0;i<112;i++){
    let a=PI*2*rng(),w=.00059+.0031*rng(),r=.63+rng()*.56;
    const k=Math.max(Math.abs(sin(a)),Math.abs(cos(a))),q=rng();
    function pos(f,t){return [f*cos(t)/k,f*sin(t)/k,q]}
    sh.quad(pos(r,a-w*.15),pos(r,a+w*.15),pos(r+.22+q*.39,a+w),pos(r+.22+q*.39,a-w),0xffffff);
  }
  const m=new T.ShaderMaterial({
    uniforms:{clock:{value:0},strength:{value:0},shift:{value:0}},transparent:true,side:T.DoubleSide,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock,shift; varying float vX,vAlpha; varying vec2 uv0;
      void main(){
        uv0=uv;float phase=fract(clock*(1.63+position.z*2.)+position.z*13.);
        vAlpha=sin(phase*3.14159)*(.32+position.z*.56);
        vec2 clip=position.xy*(.89+.33*phase);
        clip.x+=shift;clip.y+=.067;
        vX=position.z;
        gl_Position=vec4(clip,0.,1.);
      }`,
    fragmentShader:`uniform float strength; varying float vX,vAlpha; varying vec2 uv0;
      void main(){
        float mask=sin(uv0.y*3.14159)*sin(uv0.x*3.14159);
        gl_FragColor=vec4(mix(vec3(.38,.86,1.),vec3(1.,.99,.71),vX),mask*vAlpha*strength);
      }`
   });
  let o=mesh(scene,sh.geo(),m,0,0,0,false);o.renderOrder=33;o.frustumCulled=false;
  return(g,t)=>{
    m.uniforms.clock.value=t;m.uniforms.strength.value=clamp((g.v-25)/18)*.34+clamp(g.boost)*.32+(isAir(g)?.27:g.hop*.059);
    m.uniforms.shift.value=g.angle*.32;
    o.visible=g.mode==='run'&&m.uniforms.strength.value>.06
  }
}
export function makeEffects(scene,small){
  const wet=makeSpray(scene,small),sprayFx=spray(scene,small),birds=flock(scene),glitter=flecks(scene,small),rays=sunRays(scene),speedFx=streaks(scene),debris=templeFall(scene);
  return(g,t,s,car,camera,dt)=>{
    sprayFx(g,t,s,car,camera,dt);wet(g,car,camera,dt);
    birds(s,t);glitter(s,t);rays(s,t);speedFx(g,t);debris(s,camera)
  }
}
