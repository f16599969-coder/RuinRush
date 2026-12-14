import * as T from 'three';
import {weather} from './weather.js';
import {V,Shape,tex,haloMap,group,mesh,color,lump,bake,box,leaf} from './art.js';
import {point,random,split,ground,sin,cos,PI,clamp,smooth,yaw} from './race.js';
export function makeFalls(scene,small){
  const stone=weather().rock;
  let rand=random(883),banks=[],river=random(99123);
  // Stone overhang, rippled lip and vegetation behind each waterfall.
  function ledge(obj,w,h,s){
    let p=group(obj),wall=new Shape();
    const shape=Array.from({length:17},(_,j)=>[(j/16-.5)*w*1.31,river(),river()]);
    const dark=color(0x304540),sand=color(0x968669),moss=color(0x628930);
    const edge=(i,n)=>{
      let [x,a,b]=shape[i];return [
        x*[1.24,1.07,1,1,.95,1][n],
        [-h-19,-.58*h,-.091*h,-.12,.15+a*1.64,3*b+1.09][n],
        [-2+b,-1-b,-1.39-b,-.1-b,-6-b*3,-15-13*a][n]]
    };
    for(let j=0;j<16;j++){
      for(let k=0;k<5;k++){
        let c=k===4?moss.clone().multiplyScalar(.65+river()*.68):k===3?color(0x8ddbe5):sand.clone().lerp(dark,.32+.45*river());
        wall.quad(edge(j,k),edge(j+1,k),edge(j+1,k+1),edge(j,k+1),c)
      }
    }
    mesh(p,wall.geo(),leaf);
    for(let j=0;j<18;j++){
      let x=(river()-.5)*w*1.35;
      lump(p,[0x49932a,0x689d26,0x377c30,0x84a735][j%4],x,2+river()*1.41,-12-river()*6,2.1+river()*3.1,1.82+river()*1.36,2.48+river()*1.25)
    }
    for(let side of [-1,1])for(let j=0;j<5;j++){
      let x=side*(w*.541+1.156*j),y=.25+river()*1.61;
      lump(p,0x766d50,x,y-4,-1.91,2.477,5+river()*2.3,2.249);
      lump(p,0x3c8629,x,y+1.63,-1.29,2.48,.82+river(),1.64)
    }
    bake(p,true);p.children.forEach(o=>{
      o.castShadow=false;
      if(s>250){o.material=stone;o.receiveShadow=true}
    })
  }
  // Water accelerates as it falls. A mass of long, turbulent strands breaks
  // around the outcrops. Two parallax layers catch light independently.
  const flow=new T.DataTexture(Uint8Array.from({length:256*256*4},()=>rand()*256|0),256,256);
  flow.wrapS=flow.wrapT=T.RepeatWrapping;flow.magFilter=flow.minFilter=T.LinearFilter;flow.needsUpdate=true;
  const tm={value:0};
  const veil={value:.6};
  function cascade(layer,curtain=false){
    return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{mist:{value:flow},clock:tm,pass:{value:layer},opacity:curtain?veil:{value:1}},
      vertexShader:`varying vec2 st;
       void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;uniform sampler2D mist;uniform float clock,pass,opacity;
        vec4 field(vec2 p){return texture2D(mist,(p+.5)/256.);}
        void main(){
          float u=st.x,v=st.y,fall=sqrt(v+.014);
          float t=fall*21.-clock*4.5+pass*6.8;
          float bend=field(vec2(u*9.,t*.73)).r-.5;
          float col=u+(.002+.012*fall)*bend+.0017*sin(1.64*t+u*43.);
          float band=field(vec2(col*16.,.76+v*1.8)).r;
          float splits=field(vec2(col*37.,pass+v*.92)).g;
          vec4 turbulence=field(vec2(33.*col,t*1.63));
          float fine=field(vec2(168.*col,t*3.1)).r;
          float froth=field(vec2(col*82.,t*7.2+fine)).b;
          float weight=band*.37+splits*.22+turbulence.g*.173+fine*.15+froth*.15;
          float edge=smoothstep(.009,.15,min(u,1.-u)-.047*bend);
          float strands=smoothstep(.27,.64,weight+.09*edge-.13*pass);
          vec3 water=mix(vec3(.059,.214,.219),vec3(.45,.774,.83),smoothstep(.27,.63,weight));
          vec3 foam=mix(vec3(.82,1.,1.05),vec3(1.7,1.85,1.61),froth*.8+fine*.2);
          water=mix(water,foam,smoothstep(.49,.81,weight+v*.2+pass*.08));
          float shimmer=field(vec2(col*11.,1.41+v*2.)).a;
          float away=smoothstep(12.,28.,1./gl_FragCoord.w);
          float braid=field(vec2(col*21.,pass+v*2.6)).b;
          float dapple=field(vec2(col*6.7+t*.016,t*.084)).r;
          water*=(.61+shimmer*.58+pass*.13)*mix(.96,.27+.40*braid+.26*dapple,away);
          water=mix(water,vec3(.041,.267,.294),away*.52*(1.-smoothstep(.19,.57,braid)));
          
          float alpha=edge*strands*(.97-pass*.4)*smoothstep(.008,.059,v+.05*band);
          // Air perspective keeps distant cascades from competing with lane markers.
          float dist=1./gl_FragCoord.w;
          water=mix(water,vec3(.42,.656,.63),smoothstep(30.,190.,dist)*.64);
          gl_FragColor=vec4(water,alpha*opacity*smoothstep(.18,1.45,dist)*(1.-smoothstep(136.,217.,dist)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`})
  }
  const ribbon=[cascade(0),cascade(1)],screen=[cascade(0,true),cascade(1,true)];
  for(const material of [...ribbon,...screen])material.forceSinglePass=true;
  function falls(s,x,y,w,h,a,curtain=false){
    const obj=group(scene);
    const fixed=s>930&&s<1100;
    obj.position.copy(point(s,x,y));
    if(fixed){obj.position.x-=split(s,false);obj.position.y=ground(s)+y}
    obj.rotation.y=a-(fixed?0:yaw(s));
    if(!curtain)outcrop(obj,w,h,s);
    const sheets=curtain?screen:ribbon;
    const remote=s>485;
    function outcrop(obj,w,h,s){
    ledge(obj,w,h,s);
    const rocks=group(obj);
    const count=s>485?(small?18:37):86;
    for(let i=0;i<count;i++){
      const k=i%2?1:-1,inside=i>count*.69;
      const col=k*(inside?rand()*.37:.43+rand()*(s>250?.152:.37));
      const down=rand()*h*.83;
      const r=inside?.43+rand():.52+rand()*1.66;
      const zRock=s>250?inside?-1.51:-1.91+r*.58:inside?-.94:.81;
      let rock=lump(rocks,[0x606050,0x777a63,0x978468,0x707163,0x574e42][i%5],
        col*w,-down,zRock,r,1.7*r,r*1.4,s>485?0:1);
      rock.rotation.z=rand()*.52;
      if(!inside||i%2)lump(rocks,i%3?0x406434:0x668635,col*w,-down+r*1.31,zRock+.27,
        r*.88,.34*r,r*1.28,s>485?0:1)
    }
    bake(rocks,true);
    // Displace in ledge space to keep adjacent facets joined along weathered seams.
    for(const o of rocks.children){
      o.material=stone;o.receiveShadow=true;o.castShadow=false;o.layers.enable(2);
      const pos=o.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
        pos.setXYZ(i,a+.145*sin(4.51*b+c*2.4)+.13*cos(a*2.3),
          b+.087*cos(3.48*a+c)+.096*sin(b*6.1),c+.241*sin(a*3.75+b*2.19)+.18*cos(b*2.51));
      }
      o.geometry.computeVertexNormals()
    }
    }
    for(let z=0;z<(remote&&small?1:2);z++){
      const sh=new Shape(),n=remote?17:34,ns=remote?9:16;
      const vertex=(i,k)=>{
        const t=k/ns,u=i/n;
        return [(u-.5)*w*(1+t*.24+z*.074),-h*t,Math.sqrt(t)*3.86+.134*sin(i)+z*.67]
      };
      for(let k=0;k<ns;k++)for(let i=0;i<n;i++)
        sh.quad(vertex(i,k),vertex(i+1,k),vertex(i+1,k+1),vertex(i,k+1),0xffffff,[[i/n,k/ns],[(i+1)/n,k/ns],[(i+1)/n,(k+1)/ns],[i/n,(k+1)/ns]]);
      let sheet=mesh(obj,sh.geo(),sheets[z],0,0,0,false);
      sheet.layers.enable(2);sheet.renderOrder=-4+z;
    }
    const mist=[];
    for(let i=0;i<(small?8:15);i++){
      let f=curtain?2.66:w*(s===458?.41:.69),base=[(rand()-.5)*w,-y+rand()*f*.58-(curtain?.86:2.67),4+.44*rand()*f];
      if(remote&&i%2===0){
        f*=1.68;base[1]-=18+rand()*23
      }
      mist.push({f,base,i})
    }
    banks.push({obj,s,mist,curtain})
  }
  falls(79,-23,16.3,12.22,30,.88);
  falls(169,25,19,14,36,-1.04);
  // Sluice across the gate. No underlying ledge or rock geometry blocks the lane.
  falls(450.27,0,10.57,13.06,11.24,0,true);
  for(const k of [-1,1]){
    falls(458,k*14.22,19.83,24.14,79,-k*PI*.5);
    falls(516,k*34.56,21.7,19.75,87,-k*1.35);
    falls(647,k*37.19,17.46,17.82,83,-k*1.31);
  }
  falls(598,34.5,21.3,19.06,87,-1.28);
  falls(615,-32.9,19.73,35.12,91,1.44);
  falls(762,-37.5,14.89,24.14,79,1.34);
  falls(845,38.7,19.14,19.46,82,-1.38);
  falls(932,-51.3,19.88,26,82,1.34);
  falls(994,64.9,13.3,45,88,-1.35);
  falls(1056,-51.44,12.92,27.18,86,1.12);
  falls(1082,67.65,17.41,29.12,81,-1.17);

  // All the mist in the valley shares one facing-quad batch. Width, height and
  // density are carried in the diagonal of each instance's transform.
  const fog=new T.ShaderMaterial({
    uniforms:{cloud:{value:haloMap}},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      varying float density;
      void main(){
        vec4 eye=modelViewMatrix*instanceMatrix[3];
        st=uv;
        density=instanceMatrix[2].z*smoothstep(1.,6.,-eye.z)*(1.-smoothstep(101.,217.,-eye.z));
        eye.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`varying vec2 st;varying float density;uniform sampler2D cloud;
      void main(){
        gl_FragColor=vec4(.86,.97,1.,density*texture2D(cloud,st).a);
      }`
  });
  const spray=new T.InstancedMesh(new T.PlaneGeometry(),fog,300),m=new T.Matrix4(),v=V();
  spray.frustumCulled=false;spray.renderOrder=-1;spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(spray);
  const clouds=[];
  for(let d=455;d<1111;d+=small?10.4:6.41){
    const p=point(d,rand()*104-52);
    p.x-=split(d,false);p.y=ground(d)-25-rand()*26;
    clouds.push({p,d,r:32+rand()*46,offset:rand()*2*PI})
  }
  return(s,t)=>{
    tm.value=t;
    veil.value=.76-.28*smooth(420,445,s)-.32*smooth(446,455,s);
    spray.count=0;
    for(const {obj,s:d,mist,curtain} of banks){
      obj.visible=d-s>-62&&d-s<(d<250?131:217);
      if(!obj.visible)continue;
      for(const {f,base,i} of mist){
        const phase=(t*.254+.153*i)%1;
        v.set(base[0]+sin(t+i)*f*.25,base[1]+phase*f*.63,base[2]).applyQuaternion(obj.quaternion).add(obj.position);
        const r=f*(.83+phase*1.29),alpha=curtain?.244:d>250?.294:.48;
        m.makeScale(r,r,alpha*sin(phase*PI)).setPosition(v);
        spray.setMatrixAt(spray.count++,m)
      }
    }
    for(const {p,d,r,offset} of clouds){
      if(d<s-44||d>s+180)continue;
      const a=t*.317+offset;
      m.makeScale(r,r*.36,.39+.095*cos(a)).setPosition(p.x+sin(a)*3.97,p.y+cos(a)*1.57,p.z);
      spray.setMatrixAt(spray.count++,m)
    }
    if(s>815&&s<1132){
      // Thin bands under the spans reveal depth and movement through parallax.
      for(let j=0;j<(small?12:25);j++){
        const d=941+(j*37%149),a=.19*t+j*1.96;
        const p=point(d,0,0),r=49+15*cos(3.7*j);
        m.makeScale(r,r*.24,(.37+.11*sin(a))*smooth(815,901,s)*(1-smooth(1074,1132,s)))
        .setPosition(p.x-split(d,false)+3.6*sin(a)+28*cos(j*3.15)+3,-47+9*cos(j*7.4)+cos(a),p.z);
        spray.setMatrixAt(spray.count++,m)
      }
    }
    spray.visible=spray.count>0;spray.instanceMatrix.needsUpdate=true
  }
}
