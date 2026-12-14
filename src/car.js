import * as T from 'three';
import bytes from 'race:car';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {PI,clamp,sin,cos,smooth,isAir} from './race.js';
import {V,group,glow,panel,shade} from './art.js';
import {reflectionGLSL} from './reflection.js';
import {afterburner} from './plume.js';

// Specular environment term comes from the captured track. Droplets are evaluated
// in vehicle coordinates so that they stay attached to the panels while driving.
function lacquer(m,env,glass=false){
  m.customProgramCacheKey=()=>glass?'R63window3':'R63paint3';
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,env);
    s.vertexShader='varying vec3 worldSkin;varying vec3 localSkin;uniform mat4 toBody;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      worldSkin=(modelMatrix*vec4(transformed,1.)).xyz;
      localSkin=(toBody*vec4(worldSkin,1.)).xyz;`);
    s.fragmentShader=reflectionGLSL+`
    varying vec3 localSkin;
    vec2 dropHash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);
    }
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 rayIn=normalize(worldSkin-cameraPosition);
    vec3 surfaceN=transformNormalByInverseViewMatrix(normal,viewMatrix);
    vec3 skin=localSkin;
    vec2 coord=vec2(skin.x+.41*skin.z+skin.y*.66,skin.z+skin.y*.72);
    vec2 uvD=coord*54.0;
    vec2 cell=floor(uvD),ch=dropHash(cell);
    vec2 delta=fract(uvD)-.16-ch*.68;
    float diameter=length(delta*vec2(1.,1.29));
    float falloff=1.-smoothstep(3.1,10.,length(vViewPosition));
    float bead=(1.-smoothstep(.07,.23,diameter))*step(.46,ch.y)*falloff*.63;
    surfaceN=normalize(surfaceN+vec3(delta.x,delta.y,delta.x*.16)*bead*1.35);
    vec3 ray=reflect(rayIn,surfaceN);
    float fresnel=pow(1.-clamp(dot(-rayIn,surfaceN),0.,1.),4.);
    vec3 reflection=routeReflection(ray,${glass?'0.54':'1.03'});
    ${glass?`
      outgoingLight=outgoingLight*.36+reflection*vec3(.79,.96,1.07)*(.37+fresnel)+.006;
      diffuseColor.a=.475+fresnel*.34;
    `:`
      vec2 dust=dropHash(floor(coord*83.));
      float spray=smoothstep(.038,.26,.86-skin.y)*smoothstep(.778,.993,dust.x);
      float sparkles=(dust.y-.5)*.097*falloff;
      outgoingLight*=1.+sparkles;
      outgoingLight+=reflection*(.185+fresnel*.72)*vec3(1.,.95,.9);
      outgoingLight=mix(outgoingLight,vec3(.118,.063,.024),spray*.5);
    `}
    outgoingLight+=bead*(smoothstep(.017,.106,delta.y-delta.x)*.24-.038);
    #include <opaque_fragment>
    `)
  }
}
export async function makeCar(lighting,small){
  const root=group(),contact=group();
  if(!bytes)throw Error('Pack R63.glb before building the page');
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const {scene:model}=await loader.parseAsync(bytes.buffer,'');
  root.add(model);
  const body=model.getObjectByName('Chassis'),wheels=['FL','FR','RL','RR'].map(key=>({
    pivot:model.getObjectByName(key),spin:model.getObjectByName('Spin'+key)
  }));
  if(!body||wheels.some(w=>!w.pivot||!w.spin))throw new Error('R63 rig missing');
  const mats=new Map();
  lighting.env.toBody={value:new T.Matrix4()};
  model.traverse(o=>{
    if(!o.isMesh)return;
    let m=o.material,key=m.name;
    if(!mats.has(key)){
      if(key==='Paint'){
        m=new T.MeshPhysicalMaterial({color:0xff7006,side:T.DoubleSide,metalness:.31,roughness:.237,clearcoat:1,clearcoatRoughness:.142,envMapIntensity:.69});
        lacquer(m,lighting.env)
      }
      if(key==='Glass'){
        m=new T.MeshPhysicalMaterial({color:0x263f48,metalness:.18,roughness:.092,transparent:true,opacity:.52,depthWrite:false,side:T.DoubleSide});
        m.forceSinglePass=true;lacquer(m,lighting.env,true)
      }
      m.name=key;if(o.geometry.getAttribute("color"))m.vertexColors=true;
      if(['Matte','Tire','Shadow','RaisedRubber'].includes(key))m.envMapIntensity=.54;
      if(['Alloy','SportGold','DarkAlloy'].includes(key))m.envMapIntensity=1.7;
      if(key==='BrakeLED')m.emissiveIntensity=3.77;
      if(key==='HeadLED')m.emissiveIntensity=5.48;
      mats.set(key,m)
    }
    o.material=mats.get(key);o.castShadow=key!=='Glass';o.receiveShadow=true;
    if(key==='Glass')o.renderOrder=2;
    o.layers.enable(2)
  });
  const led=mats.get('BrakeLED'),glints=[];
  const shadeM=shade.clone();
  panel(contact,shadeM,0,.047,.057,4.21,6.95,-PI/2);
  panel(contact,shadeM,0,.045,.057,3.38,5.69,-PI/2);
  for(let k of [-1,1]){
    for(let z of [-1.475,1.475])panel(contact,shadeM,k*.93,.049,z,.891,1.26,-PI/2);
    glints.push(glow(body,0xff270b,k*.754,.915,2.415,1.1,.246,.34));
    glow(body,0xf6fbff,k*.713,.827,-2.34,1.1,.27,.51);
    glow(body,0x7ad9ff,k*.713,.827,-2.36,1.92,.69,.13)
  }
  const flames=afterburner(body,small);
  const baseY=body.position.y;
  const base=wheels.map(w=>w.pivot.position.y);
  return {root,contact,flames,body,model,update(g,t){
    const menu=g.mode==='ready',flight=isAir(g)?1:clamp(g.hop),run=menu?0:1;
    const age=.65-g.land,bounce=g.land?Math.exp(-5.82*age)*sin(age*22.5):0;
    const rumble=run*(1-flight)*(.008*sin(g.d*2.37)+.007*cos(g.d*1.15))+.003*sin(27*t);
    const acc=clamp(g.boost*3)*smooth(0,.18,(g.boostDuration||1.5)-g.boost);
    body.position.y=baseY+rumble-.187*bounce+.071*flight;
    body.rotation.z=-.18*g.angle+run*(.003*sin(2.5*g.d));
    body.rotation.x=run*(.036*acc-.086*g.brake-.081*g.impact-.077*bounce)+.0017*sin(10*t);
    body.updateWorldMatrix(true,false);
    lighting.env.toBody.value.copy(body.matrixWorld).invert();
    wheels.forEach(({pivot,spin},i)=>{
      pivot.position.y=base[i]+.006*run*sin(g.d*2.91+i*.84)*(1-flight);
      pivot.rotation.y=i<2?-.68*g.angle:0;
      spin.rotation.x=-g.odometer/.438
    });
    contact.visible=!isAir(g)&&g.mode!=='crash'&&g.mode!=='dead';
    shadeM.opacity=.76*(1-smooth(.02,2.19,g.hop));
    const stop=g.brake>0||g.impact>.1;
    if(led)led.emissiveIntensity=stop?6.1:1.58;
    for(const a of glints)a.material.opacity=stop?.76:.36;
    flames.update(g,t)
  }}
}
