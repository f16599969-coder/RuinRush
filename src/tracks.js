import * as T from 'three';
import {V} from './art.js';
import {smooth,isAir} from './race.js';

// A pair of continuous ribbons. Each station stores the inner and outer edge
// of both rear contact patches, so no gaps open between frames on slower devices.
export function tireMarks(scene){
  const geo=new T.BufferGeometry(),capacity=64;
  const attr=(key,n)=>{
    const a=new T.BufferAttribute(new Float32Array(capacity*4*n),n).setUsage(T.DynamicDrawUsage);
    geo.setAttribute(key,a);return a
  };
  const p=attr('position',3),uv=attr('uv',2),alpha=attr('intensity',1);
  const idx=new T.BufferAttribute(new Uint16Array(capacity*12),1).setUsage(T.DynamicDrawUsage);
  geo.setIndex(idx);
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`attribute float intensity;varying vec3 st;
      void main(){st=vec3(uv,intensity);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 st;
      void main(){
        float t=st.x;
        float shoulder=smoothstep(0.,.14,min(t,1.-t));
        float tread=.78+.12*sin(t*52.)+.1*sin(t*125.+st.y*2.);
        float ribs=smoothstep(.0,.035,abs(abs(t-.5)-.228));
        gl_FragColor=vec4(.042,.067,.071,st.z*shoulder*tread*mix(.5,1.,ribs));
      }`
  }));
  mesh.frustumCulled=false;mesh.visible=false;mesh.material.forceSinglePass=true;
  scene.add(mesh);
  const row=[];let last=-1,stroke=0,active=false;
  return (g,car)=>{
    const s=g.d;
    if(g.mode!=='run'||s<last||s-last>5){row.length=0;active=false}
    last=s;
    const slip=g.mode==='run'&&!isAir(g)&&g.hop<.01&&(g.drift>.18||g.brake>.06);
    if(slip&&!active)stroke++;
    active=slip;
    while(row.length&&s-row[0].s>15)row.shift();
    if(slip&&(!row.length||row.at(-1).stroke!==stroke||s-row.at(-1).s>=.29)){
      const pts=[-1.104,-.815,.815,1.104].map(x=>V(x,.038,1.475).applyQuaternion(car.quaternion).add(car.position));
      row.push({s,stroke,pts,strength:.35*Math.max(g.drift,smooth(.06,.26,g.brake))})
    }
    mesh.visible=row.length>1;
    if(!mesh.visible)return;
    let k=0;
    for(let i=0;i<row.length;i++){
      const a=row[i],base=i*4,fade=1-smooth(3.4,14.98,s-a.s);
      for(let j=0;j<4;j++){
        const b=a.pts[j];p.setXYZ(base+j,b.x,b.y,b.z);
        uv.setXY(base+j,j%2,a.s);alpha.setX(base+j,a.strength*fade)
      }
      if(i&&a.stroke===row[i-1].stroke)for(let j of [base,base+2]){
        idx.array.set([j-4,j-3,j,j,j-3,j+1],k);k+=6
      }
    }
    p.needsUpdate=uv.needsUpdate=alpha.needsUpdate=idx.needsUpdate=true;
    geo.setDrawRange(0,k)
  }
}
