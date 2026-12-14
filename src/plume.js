import * as T from 'three';
import {clamp,sin,PI,smooth} from './race.js';
import {V,group,glow,mesh} from './art.js';

// A small framebuffer patch behind each pipe is refracted before drawing the flame cores.
function shimmer(p,small){
  const size=small?108:216;
  const tex=new T.FramebufferTexture(size,size);
  tex.minFilter=tex.magFilter=T.LinearFilter;
  const u={back:{value:tex},origin:{value:new T.Vector2()},extent:{value:size},tick:{value:0}};
  const fx=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:u,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D back;uniform vec2 origin;uniform float extent,tick;
    varying vec2 v;
    void main(){
      vec2 q=(gl_FragCoord.xy-origin)/extent;
      if(min(q.x,q.y)<.04||max(q.x,q.y)>.96)discard;
      float e=1.-smoothstep(.09,.495,length(v-.5));
      float dx=sin(v.y*38.-tick*31.+sin(v.x*18.32+tick*15.2));
      float dy=sin(v.x*18.+v.y*29.-tick*27.);
      vec2 uv=q+vec2(dx,dy)*.013*e;
      gl_FragColor=vec4(texture2D(back,uv).rgb,e*.84);
    }`});
  const tile=mesh(p,new T.PlaneGeometry(1.12,1.38),fx,0,.13,.794,false);
  tile.renderOrder=4;
  const px=new T.Vector2(),coord=V(),orient=new T.Quaternion();
  tile.onBeforeRender=(renderer,scene,camera)=>{
    if(renderer.getRenderTarget())return;
    renderer.getDrawingBufferSize(px);
    if(px.x<size||px.y<size)return;
    coord.setFromMatrixPosition(tile.matrixWorld).project(camera);
    u.origin.value.set(Math.floor(clamp((coord.x*.5+.5)*px.x-size*.5,0,px.x-size)),Math.floor(clamp((coord.y*.5+.5)*px.y-size*.5,0,px.y-size)));
    renderer.copyFramebufferToTexture(tex,u.origin.value)
  };
  return {tile,tick:u.tick}
}
export function afterburner(body,small){
  const root=group(body),jets=[];
  let material;
  for(const sign of [-1,1]){
    const nozzle=group(root);
    nozzle.position.set(sign*.685,.464,2.427);
    const heat=shimmer(nozzle,small);
    const u={tick:{value:0},start:{value:0},side:{value:sign}};
    const mat=new T.ShaderMaterial({uniforms:u,depthWrite:false,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,
      vertexShader:`uniform float tick,side,start;varying vec2 st;varying float rim;
        void main(){
          float z=position.z;
          st=uv;
          float a=uv.x*6.283185;
          float phase=z*16.-tick*45.+side;
          float r=.090*(1.-.92*z)*(.87+sin(phase+a*2.)*.16+sin(a*3.-tick*19.+z*8.)*.15)+.043*sin(3.14159*z);
          r*=1.+.36*start;
          vec3 p=vec3(cos(a)*r+sin(phase)*.016*z,sin(a)*r+.055*z*z+.022*sin(phase*1.37)*z,z);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          rim=abs(dot(normalize(normalMatrix*vec3(cos(a),sin(a),.112)),normalize(-mv.xyz)));
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`uniform float start,tick,side;varying vec2 st;varying float rim;
        void main(){
          float z=st.y;
          float x=sin(st.x*18.84956+side+z*19.-tick*19.)*.09;
          float a=(1.-smoothstep(.22,1.,z+x))*(.19+.75*rim);
          float core=1.-smoothstep(.04,.72,z+x);
          vec3 cool=mix(vec3(.032,.197,1.),vec3(.54,.95,1.),core);
          vec3 hot=mix(vec3(1.,.084,.009),vec3(1.,.82,.48),core);
          gl_FragColor=vec4(mix(cool,hot,start),a);
        }`});
    mat.forceSinglePass=true;
    const geo=new T.PlaneGeometry(1,1,small?10:16,small?12:20);
    for(let i=0;i<geo.attributes.position.count;i++)geo.attributes.position.setXYZ(i,0,0,geo.attributes.uv.getY(i));
    const jet=mesh(nozzle,geo,mat,0,0,0,false);
    jet.renderOrder=6;jet.frustumCulled=false;
    const aura=glow(nozzle,0x4eabff,0,.03,.34,1.18,.81,.78),tip=glow(nozzle,0xe3ffff,0,.001,.047,.39,.345,.95);
    aura.renderOrder=tip.renderOrder=7;
    jets.push({sign,jet,heat,aura,tip,u})
  }
  return {root,heats:jets.map(a=>a.heat.tile),update(g,t){
    const a=(g.boostDuration||1.5)-g.boost,burst=1-smooth(.074,.235,a);
    root.visible=g.boost>0&&g.mode!=='ready';if(!root.visible)return;
    const power=smooth(0,.17,g.boost)*(g.boostKind==='bridge'?1.42:g.boostKind==='drift'?.86:1);
    for(const {sign,heat,jet,u,aura,tip} of jets){
      heat.tick.value=u.tick.value=t;u.start.value=burst;
      jet.scale.z=(.98+.18*sin(83*t+sign)+.11*sin(47*t+sign)+burst*.21)*power;
      aura.material.color.setHex(burst>.54?0xff5011:0x1f7eff);
      aura.material.opacity=(.65+.21*sin(t*93))*power;tip.material.opacity=power*.96
    }
  }}
}
