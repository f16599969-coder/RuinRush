import * as T from 'three';
import {river} from './river.js';
import {V,mesh,Shape,flat,color,bright,tex,haloMap,glow,group} from './art.js';
import {random,PI,sin,cos,mix,smooth} from './race.js';
export const SUN=V(-.81,.89,-.74).normalize();
function skyMesh(scene){
  // Clouds are evaluated on a dome in world space. The sun is placed at the same bearing as the key light.
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,
    uniforms:{time:{value:0},sunRay:{value:SUN}},
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec3 dir;uniform float time;uniform vec3 sunRay;
      float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n(vec2 x){
        vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float cloud(vec2 uv){
        return n(uv)*.54+n(uv*2.7+7.6)*.26+n(uv*6.3-11.)*.13+n(uv*13.6)*.07;
      }
      void main(){
        vec3 d=normalize(dir);float a=max(.0,d.y);
        vec3 sky=mix(vec3(.93,.962,.856),vec3(.26,.753,.92),smoothstep(-.06,.32,a));
        sky=mix(sky,vec3(.057,.408,.765),smoothstep(.22,.88,a));
        vec2 uv=d.xz*2.5/(a+.09)+vec2(time*.008,0.);
        float f=cloud(uv);
        vec3 clouds=mix(vec3(.71,.84,.88),vec3(1.,1.,.967),smoothstep(.39,.68,f));
        sky=mix(sky,clouds,smoothstep(.485,.59,f)*smoothstep(.015,.14,a));
        float sd=max(0.,dot(d,sunRay));
        sky+=vec3(.46,.31,.08)*pow(sd,9.)+vec3(1.,.77,.35)*pow(sd,95.);
        sky=mix(vec3(.62,.812,.79),sky,smoothstep(-.18,.022,d.y));
        sky=pow(sky,vec3(2.2))*1.26+vec3(1.,.8,.49)*(3.4*pow(sd,201.)+13.*pow(sd,3600.));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  let dome=mesh(scene,new T.SphereGeometry(620,28,20),mat,0,0,0,false);
  dome.frustumCulled=false;dome.renderOrder=-10;
  return dome
}
// Layered tropical karst spires, like a giant open-air amphitheatre behind the track.
function ridges(){
  let rng=random(33),sh=new Shape();
  for(let layer=0;layer<3;layer++){
    let rad=430-layer*80;
    for(let j=0;j<47;j++){
      const a=(j+rng()*.39)*PI*2/47,A=rad*(1+rng()*.14),w=(32+rng()*42)*(.9-layer*.08),h=(36+rng()**2*89)*(1-layer*.18),x=A*cos(a),z=A*sin(a);
      let light=color([0xaaced2,0x82bac0,0x5b9fa2][layer]),dark=color([0x8db6c4,0x67a1ac,0x41818c][layer]);
      let ring=Array.from({length:13},(_,k)=>{
        let B=PI*2*k/13,l=.67+.41*rng();return [l*cos(B),l*sin(B),rng()]
      });
      let prev;
      for(let i=0;i<=7;i++){
        let y=[-150,-22,.3*h,.51*h,.89*h,.97*h,h,h*1.035][i],scale=[2.2,1.45,1.04,.83,.68,.55,.31,.001][i];
        let pts=ring.map(q=>[x+q[0]*w*scale+w*.09*sin(i),y+h*(q[2]-.6)*.11,z+q[1]*w*scale]);
        if(prev)for(let k=0;k<13;k++){
          let k2=(k+1)%13;
          let co=dark.clone().lerp(light,(.5-.46*ring[k][0])*(i>4?.94:.75));
          if(i>=5)co.lerp(color([0xafd8c9,0x91c6b0,0x76b99c][layer]),.46);
          let low=co.clone().lerp(color(0xc8dfd5),i<=2?.77:.14);
          sh.quad(prev[k],prev[k2],pts[k2],pts[k],[low,low,co,co])
        }
        prev=pts
      }
    }
  }
  // The distant silhouettes live behind every landmark, including the summit
  // visible across the broken bridge. Do not let them clip the far temple.
  let m=new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec3 ridgePoint,ridgeTone;
      void main(){
        ridgePoint=position;ridgeTone=color;
        vec3 p=position;
        p.y+=.67*sin(1.31*p.x+2.19*p.z)+.36*sin(p.z*3.15);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 ridgePoint,ridgeTone;
      float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
      float f(vec2 p){
        vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
        return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);
      }
      void main(){
        vec2 uv=vec2(ridgePoint.x+ridgePoint.z*.69,ridgePoint.y*.53);
        float bands=f(uv*.161)*.47+f(uv*.49)*.32+f(uv*1.71)*.21;
        float mist=1.-smoothstep(8.,47.,ridgePoint.y+13.*(bands-.5));
        vec3 stone=ridgeTone*mix(.7,1.19,bands);
        vec3 moss=stone*vec3(.71,.995,.7);
        vec3 tint=mix(stone,moss,smoothstep(.33,.62,bands));
        gl_FragColor=vec4(mix(tint,vec3(.5,.79,.819),.12+.58*mist),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  let o=mesh(null,sh.geo(),m,0,0,0,false);o.renderOrder=-8;return o
}
export function makeSky(scene){
  let dome=skyMesh(scene),peaks=ridges();scene.add(peaks);
  // Deep river floor, visible during the jump.
  const flow=river(scene);
  return (camera,t)=>{
    flow(t);
    dome.layers.enable(2);peaks.layers.enable(2);dome.position.copy(camera.position);dome.material.uniforms.time.value=t;
    peaks.position.set(camera.position.x*.88,-20,camera.position.z*.94)
  }
}
