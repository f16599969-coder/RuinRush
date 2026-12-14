import * as T from 'three';
import data from 'race:probes';
import {V,envMap} from './art.js';
import {point,clamp} from './race.js';

// Cache a short row of HDR environment captures from the actual track. Runtime lookups
// need only two samplers. X,Y,Z describe the capture centre and W the crossover.
export async function loadLighting(){
  const loader=new T.TextureLoader();
  const anchors=await Promise.all(data.map(async([d,src,upper])=>{
    const texture=await loader.loadAsync(src);
    texture.wrapS=T.RepeatWrapping;
    return {d,texture,upper,pos:V().copy(point(d,0,1.31,upper))}
  }));
  anchors.sort((a,b)=>a.d-b.d);
  const lower=anchors.filter(p=>!p.upper);
  const skyway=anchors.filter(p=>p.upper||p.d<=930||p.d>=1100);
  const fallback=anchors.length?anchors.reduce((a,b)=>Math.abs(b.d-64)<Math.abs(a.d-64)?b:a).texture.clone():envMap();
  fallback.colorSpace=T.SRGBColorSpace;
  fallback.mapping=T.EquirectangularReflectionMapping;fallback.needsUpdate=true;
  const env={
    skyA:{value:fallback},skyB:{value:fallback},originA:{value:V()},originB:{value:V()},fraction:{value:0},clock63:{value:0},eye63:{value:V()}
  };
  const sync=(s,t,car,high)=>{
    env.clock63.value=t;env.eye63.value.copy(car);
    const path=high?skyway:lower;
    if(path.length<2)return;
    let j=1;while(j<path.length-1&&path[j].d<s)j++;
    const a=path[j-1],b=path[j],f=clamp((s-a.d)/(b.d-a.d));
    env.skyA.value=a.texture;env.skyB.value=b.texture;
    env.originA.value.copy(a.pos);env.originB.value.copy(b.pos);
    env.fraction.value=f*f*(3-2*f)
  };
  return {fallback,sync,env}
}
export const reflectionGLSL=`
  varying vec3 worldSkin;
  uniform sampler2D skyA,skyB;
  uniform vec3 originA,originB,eye63;
  uniform float fraction,clock63;
  vec3 reflectionSample(sampler2D station,vec3 ray,vec3 anchor,float lod){
    // Approximate first intersection with the envelope of the trees / temple.
    vec3 p=worldSkin+ray*(9.8+5.5*max(.0,ray.y))-anchor;
    vec3 d=normalize(p);
    vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);
    vec3 c=textureLod(station,uv,lod).rgb;c*=c;
    return min(vec3(10.),c/max(vec3(.045),1.-c));
  }
  vec3 routeReflection(vec3 ray,float lod){
    return mix(reflectionSample(skyA,ray,originA,lod),reflectionSample(skyB,ray,originB,lod),fraction);
  }
`;
// Offline-only diagnostic, invoked by tools/probes.mjs. No cube renders during gameplay.
export function bakeStation(renderer,scene,anchor){
  const cube=new T.WebGLCubeRenderTarget(192,{type:T.HalfFloatType});
  const at=new T.CubeCamera(.14,375,cube);
  at.position.copy(anchor);
  at.update(renderer,scene);
  const w=anchor.z>-225?640:448,h=w/2;
  const temp=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
  const screen=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{field:{value:cube.texture}},
    vertexShader:`varying vec2 grid;void main(){grid=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 grid;uniform samplerCube field;
    void main(){
      float a=(grid.x-.5)*6.2831853,b=(.5-grid.y)*3.14159265;
      vec3 ray=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));
      vec3 c=max(vec3(0.),textureCube(field,ray).rgb);
      gl_FragColor=vec4(sqrt(c/(c+1.)),1.);
    }`
  }));
  screen.add(quad);
  renderer.setRenderTarget(temp);renderer.render(screen,cam);
  const buf=new Uint8Array(w*h*4);
  renderer.readRenderTargetPixels(temp,0,0,w,h,buf);
  renderer.setRenderTarget(null);
  temp.dispose();quad.geometry.dispose();quad.material.dispose();cube.dispose();
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf.buffer),w,h),0,0);
  return canvas.toDataURL('image/webp',.84)
}
