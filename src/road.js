import {wetStone} from './wet.js';
import * as T from 'three';
import {PI,clamp,mix,random,point,sin,cos,bend,ground,surface,split,turns,yaw,slope,smooth} from './race.js';
import {V,tex,grain,mesh,box,group,color,Shape,bake,gray,flat,leaf,bright,panel,mat} from './art.js';
export const W=6.18;
function makeRoadGeom(start,end,upper=false,broken=false,fork=false){
  let sh=new Shape(),mid=(start+end)/2,origin=point(mid,0,0,upper);
  if(broken){
    // Spin each falling segment around the old deck at its own station, never around
    // the lower branch (which is more than 40 m away at mid-span).
    origin=point(mid,0,0,true);origin.y=ground(mid)+mix(1.98,3.4,(mid-959)/88)
  }
  let count=Math.ceil((end-start)/1.5);
  let arr=upper&&start>=1047;
  const coords=(s,x,h)=>{
    // Make a continuous edge across the split. Widen the outside of each diverging bend.
    if(fork){
      const dx=split(s,true)-split(s,false);
      const q=point(s,x+(x===0?dx/2:x<0?dx:0),h,false);
      return [q.x-origin.x,q.y-origin.y,q.z-origin.z]
    }
    if(broken){
      const ax=point(s,x*mix(1,.69,(s-959)/88),0,true);
      return [ax.x-origin.x,ground(s)+mix(1.98,3.4,(s-959)/88)+h-origin.y,ax.z-origin.z]
    }
    const q=point(s,x*(arr?mix(.69,1,smooth(1056,1073,s)):1),h,upper);
    return [q.x-origin.x,q.y-origin.y,q.z-origin.z]
  };
  for(let j=0;j<count;j++){
    let a=mix(start,end,j/count),b=mix(start,end,(j+1)/count);
    const lane=(xl,xr,hl,hr,c,uvLeft,uvRight)=>{
      sh.quad(coords(a,xl,hl),coords(a,xr,hr),coords(b,xr,hr),coords(b,xl,hl),c,
        [[xl,a],[xr,a],[xr,b],[xl,b]])
    };
    lane(-W,W,0,0,0xffffff,0,1);
    if(broken)for(const side of [-1,1]){
      const x=side*4.4;
      lane(x,x+side*.39,.04,.04,0xffbd32,0,1);
      lane(x+side*.69,x+side*.82,.04,.04,0xffdc5b,0,1)
    }
    for(let side of [-1,1]){
      let l=side*5.83,r=side*6.31;
      const pale=upper?0xffcc55:(Math.floor(mid/4)%2===0?0xffb849:0x75918f);
      lane(l,l,.003,.205,0x544639,0,.08);
      lane(l,r,.204,.204,pale,.2,.24);
      lane(r,r,.204,-.6,0x746558,.37,.55);
      lane(r,side*5.68,-.6,-1.78,0x4d5456,.42,.52);
      lane(side*5.68,side*5.68,-1.78,-2.16,0x98957a,.51,.56)
    }
  }
  // End faces are visible as the bridge breaks up.
  for(let d of [start,end])
    sh.quad(coords(d,-W,0),coords(d,W,0),coords(d,W,-2.15),coords(d,-W,-2.15),0x756553);
  return {geo:sh.geo(),origin,mid}
}
export function place(o,s,x=0,y=0,rot=0,upper=false){
  o.position.copy(point(s,x,y,upper));o.rotation.y=-yaw(s,upper)+rot;return o
}
export function makeRoad(scene,small){
  const wet=wetStone(small),material=wet.mat,deck=group(scene);
  const segments=[];
  function path(start,end,u=false,broke=false,fork=false){
    const n=Math.ceil((end-start)/(broke?3.7:5.5));
    for(let i=0;i<n;i++){
      let {geo,origin,mid}=makeRoadGeom(mix(start,end,i/n),mix(start,end,(i+1)/n),u,broke,fork);
      let obj=mesh(deck,geo,material,origin.x,origin.y,origin.z,false);
      segments.push({obj,origin,mid,broke,u})
    }
  }
  path(-46,930);path(930,950,false,false,true);path(950,1073);path(1073,1100,false,false,true);
  path(1100,1310);path(950,959,true);path(1047,1073,true);path(959,1047,false,true);
  // Soft-edged golden entry bands on the four true curves.
  const bars=[];
  const stripe=new T.MeshBasicMaterial({color:0xffc128,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide});
  for(let {d,dir} of turns){
    let geo=new Shape(),pos=point(d);
    for(let n=0;n<4;n++){
      let s=d-5+n*3;
      let pts=(x,z)=>{let q=point(s+z,x*dir,.036);return [q.x-pos.x,q.y-pos.y,q.z-pos.z]};
      for(let i=-1;i<=1;i++){
        let x=3.55*i;
        geo.quad(pts(x-1,-.75),pts(x-.35,-.75),pts(x+1,.07),pts(x+.39,.07),0xffffff);
        geo.quad(pts(x+.39,.07),pts(x+1,.07),pts(x-.35,.9),pts(x-1,.9),0xffffff)
      }
    }
    let a=mesh(deck,geo.geo(),stripe,pos.x,pos.y,pos.z,false);
    bars.push({a,d})
  }
  // Jump chevrons. Individual stripe vertices follow the launch parabola.
  const launch=new Shape();
  // Gold arrows lead into the inside lane. Keep the first two launch stripes
  // narrow until the gold and turquoise decks are completely separate.
  for(const s of [896,908,920,932]){
    const p=(x,z)=>Object.values(point(s+z,x-3.28-.36*z,.055,true));
    for(const k of [-1,1])
      launch.quad(p(1.57*k,-1.7),p(0,.66),p(0,1.98),p(1.57*k,-.38),0xffc528)
  }
  for(let i=0;i<6;i++){
    const s=939+i*3.4,widen=smooth(939,951,s),w=mix(2.12,4.85,widen);
    const pt=(x,z)=>Object.values(point(s+z,x-1.42*(1-widen),.08,true));
    for(let k of [-1,1])launch.quad(pt(k*w,-1),pt(0,1),pt(0,2.2),pt(k*w,.2),i%2?0xffb017:0xfff5a1)
  }
  const landing=new Shape();
  for(let s=1048;s<1068;s+=2){
    for(let k of [-1,1]){
      let pt=(x,z)=>Object.values(point(s+z,x*k,.079,true));
      landing.quad(pt(2.84,0),pt(3.51,0),pt(3.51,2),pt(2.84,2),0xffbf16)
    }
  }
  let jump=mesh(deck,launch.geo(),flat,0,0,0,false),pad=mesh(deck,landing.geo(),flat,0,0,0,false);

  const right=new Shape();
  for(let i=0;i<7;i++){
    const s=943+i*3.6;
    for(const side of [-1,1]){
      const p=(x,z)=>Object.values(point(s+z,x*side+1.26*(1-smooth(943,952,s)),.065,false));
      right.quad(p(3.48,-.9),p(0,1),p(0,1.72),p(3.48,-.18),0x42ffe2)
    }
  }
  const safe=mesh(deck,right.geo(),flat,0,0,0,false);
  let finishMap=tex(512,96,(g,w,h)=>{
    for(let i=0;i<24;i++)for(let j=0;j<4;j++){
      g.fillStyle=(i+j)%2?'#161e22':'#f7f5db';g.fillRect(i*22,j*24,22,24)
    }
    g.fillStyle='#ffb62a';g.fillRect(0,0,w,7);g.fillRect(0,89,w,7)
  });
  let finish=place(panel(deck,matWithMap(finishMap),0,0,0,11.6,2.34),1200,0,.057);
  finish.rotation.x=-PI/2+slope(1200);
  const draw=(g,t,focus=g.d)=>{
    const s=focus;
    for(let {obj,mid,origin,broke,u} of segments){
      const delta=s-mid;
      obj.visible=!(broke&&s>960)&&delta<(g.mode==='ready'?102:46)&&delta>-237;
      if(!obj.visible)continue;
      let f=broke&&g.mode==='ready'&&s>=936?2:g.mode==='ready'?0:broke?(g.d-897-(mid-959)*.203)/22:(g.d-g.threat-mid)/26;
      if(g.mode!=='ready'&&g.d<44&&mid<30&&!broke)f=Math.max(f,(g.d-8.79-mid)/23);
      if(g.mode==='crash'||g.mode==='dead')f=broke?f:Math.max(f,g.crash-(mid-g.d)*.032);
      // The safe route must be readable from the split. The disused ramp is narrowest here.
      if(broke&&g.d<885)f=0;
      if(f>1.62){obj.visible=false;continue}
      f=clamp(f,0,1.62);
      obj.position.y=origin.y-14.2*f*f;
      obj.position.x=origin.x+sin(mid*5)*f*2.6;
      obj.rotation.z=f*(broke?1.75:.83)*sin(mid);obj.rotation.x=-f*(broke?.58+.53*cos(mid*3.):.7)
    }
    for(let {a,d} of bars)a.visible=d>s-15&&d<s+108;
    stripe.opacity=.81+.14*sin(t*8);
    safe.visible=jump.visible=pad.visible=s>735&&s<1101;
    finish.visible=s>960
  }
  return {draw,deck,wet}
}
function matWithMap(map){return new T.MeshLambertMaterial({map,side:T.DoubleSide})}
