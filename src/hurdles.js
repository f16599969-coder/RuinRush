import {gates,HOP,point,slope,PI,sin,smooth} from './race.js';
import {box,group,chunk,bright,bake,panel,mesh,Shape,flat,glow,tex,sticker} from './art.js';
import {place} from './road.js';

const jade=bright(0x17ffe4),white=bright(0xbafffc),gold=0xecaf40,dark=0x133737;
const sign=sticker(tex(256,256,(g,w,h)=>{
  for(const y of [0,88]){
    g.beginPath();g.moveTo(10,y+76);g.lineTo(128,y+12);g.lineTo(246,y+76);
    g.lineTo(246,y+142);g.lineTo(128,y+81);g.lineTo(10,y+142);g.closePath();
    g.fillStyle=y?'#0bfbde':'#d4fff8';g.strokeStyle='#08474f';g.lineWidth=15;g.stroke();g.fill()
  }
}),true);
function barrier(h){
  const p=group();
  for(let i=-1;i<=1;i++){
    let x=i*3.69;
    chunk(p,x,h*.46,0,3.67,h*.98,.94,0x315a51,.13);
    chunk(p,x,h*.5,.377,3.48,h*.72,.34,dark,.081);
    for(let n=-1;n<=1;n++){
      for(let k of [-1,1]){
        box(p,n?jade:white,x+n*1.1+k*.235,h*.51,.571,.561,.128,.047).rotation.z=-k*.57;
      }
    }
    for(let s of [.13,.9])box(p,gold,x,h*s,.542,3.62,.079,.12,.025);
    box(p,jade,x,h-.054,0,3.64,.084,.695)
  }
  return bake(p,true)
}
function runup(d){
  const s=new Shape();
  const pt=(x,z)=>Object.values(point(d-14+z,x,.064));
  for(let lane of [-3.6,0,3.6]){
    for(let i=-1;i<=1;i++){
      let z=2.22*i;
      for(let k of [-1,1]){
        const tip=pt(lane,z+1),end=pt(lane+k*1.51,z-.36);
        s.quad(pt(lane,z-.11),pt(lane+k*1.51,z-1.47),end,tip,0x006866);
        s.quad(pt(lane,z+.16),pt(lane+k*1.51,z-1.2),end,tip,i?0x1dfce3:0xbaffff)
      }
    }
  }
  for(let k of [-1,1]){
    for(let i=-3;i<=3;i++){
      let a=i*2.12;
      s.quad(pt(k*5.33,a-.92),pt(k*5.62,a-.73),pt(k*5.62,a+.92),pt(k*5.33,a+.73),0x29f7e3)
    }
  }
  return mesh(null,s.geo(),flat,0,0,0,false)
}
export function makeHurdles(scene){
  const objects=gates.map(gate=>{
    const {d,h}=gate,frame=place(group(scene),d);
    frame.rotation.order='YXZ';frame.rotation.x=slope(d);
    const wall=barrier(h),posts=group(frame),mark=runup(d);
    frame.add(wall);scene.add(mark);
    for(let k of [-1,1]){
      let x=k*5.693;
      const height=h+1.67;
      chunk(posts,x,height*.5,0,.81,height,1.18,0x314440,.15);
      for(let y of [.27,h,height-.24]){
        chunk(posts,x,y,0,.915,.23,1.3,gold,.059)
      }
      box(posts,jade,x,height*.5,.667,.24,height*.8,.038);
      box(posts,white,x,height+.16,0,.438,.438,.438).rotation.z=PI/4;
      glow(frame,0x1affe5,x,height+.16,.31,2.24,2.24,.64)
    }
    bake(posts,true);
    const arrow=panel(frame,sign,0,h+1.3,.39,2.45,2.13);
    return {frame,wall,gate,arrow,mark}
  });
  return(g,t,s)=>{
    for(const {frame,wall,gate,arrow,mark} of objects){
      const delta=gate.d-s;
      frame.visible=mark.visible=g.mode!=='ready'&&delta<106&&delta>-11;
      if(!frame.visible)continue;
      mark.visible=delta>2;
      arrow.visible=delta<60&&delta>4&&g.hop<.38;
      arrow.position.y=gate.h+1.44+.19*sin(t*7.1);
      wall.position.y=g.gateHits.has(gate)?-(gate.h+.2)*smooth(-HOP.margin,-HOP.margin+1.98,-delta):0
    }
  }
}
