import * as T from 'three';
import {random,PI,sin,cos,mix} from './race.js';
import {Shape,group,tube,lump,color,bake,mesh,leaf,gray} from './art.js';
const pick=(a,r)=>a[Math.floor(r()*a.length)];
// Joined rings stay watertight where trunks change direction. Fluting and
// buttresses break up the bark at the base while maintaining smooth normals.
function trunkLoft(p,rows,steps,hardwood){
  const shape=new Shape(),aBase=hardwood?0x806c50:0x86765e;
  let prev;
  for(let j=0;j<rows.length;j++){
    let [x,y,z,r]=rows[j],ring=[];
    for(let n=0;n<steps;n++){
      let a=2*PI*n/steps;
      let bulge=hardwood?1+.084*cos(a*5)+.091*sin(a*3.14+j*.53):1+.037*cos(a*2+j*.872);
      let pos=[x+r*bulge*cos(a),y,z+r*bulge*sin(a)];
      let shade=hardwood?.87+.11*cos(a*4.3):.92+.04*(j%2)+.083*sin(a);
      ring.push({pos,tint:color(aBase).multiplyScalar(shade)})
    }
    if(prev)for(let n=0;n<steps;n++){
      let k=(n+1)%steps,a=prev[n],b=prev[k],c=ring[n],d=ring[k];
      shape.quad(a.pos,c.pos,d.pos,b.pos,[a.tint,c.tint,d.tint,b.tint])
    }
    prev=ring
  }
  const g=shape.geo(),v=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<v.count;i++){
    const j=rows.findIndex(row=>Math.abs(row[1]-v.getY(i))<.0001);
    const [x,,z]=rows[j];
    let a=Math.atan2(v.getZ(i)-z,v.getX(i)-x);
    n.setXYZ(i,.952*cos(a)+.047*n.getX(i),.127+.12*n.getY(i),.952*sin(a)+.047*n.getZ(i))
  }
  mesh(p,g,gray)
}

// Split the lamina along a raised spine. UVs address one of four cutout atlas tiles.
function leafStrip(sh,root,a,len,wide,rise,arc,droop,tint,tile,steps,twist=0){
  const x=cos(a),z=sin(a);
  const pt=(u,j)=>{
    const t=wide*j,dx=Math.cos(twist)*t;
    return [root[0]+x*len*u-z*dx,root[1]+u*rise+4*u*(1-u)*arc-droop*Math.abs(t)+Math.sin(twist)*t,root[2]+z*len*u+x*dx]
  };
  const uv=(u,j)=>[(tile%2+(j+1)*.494+.006)*.5,1-(Math.floor(tile/2)+.994-u*.988)*.5];
  let c=color(tint),shade=c.clone().multiplyScalar(.42),sunlit=c.clone().multiplyScalar(1.46);
  for(let i=0;i<steps;i++){
    let l=i/steps,h=(i+1)/steps;
    let base=shade.clone().lerp(sunlit,Math.min(1.,l*1.69)),tip=shade.clone().lerp(sunlit,Math.min(1.,h*1.69));
    for(let k of [-1,1])sh.quad(pt(l,0),pt(h,0),pt(h,k),pt(l,k),
      [base,tip,tip.clone().multiplyScalar(.82),base.clone().multiplyScalar(.74)],
      [uv(l,0),uv(h,0),uv(h,k),uv(l,k)])
  }
}
function palm(r,variant,small){
  const p=group(),sh=new Shape(),h=variant?11.23:8.22,lean=variant?2.92:-1.87;
  const pos=t=>[lean*t*t,h*t,1.09*Math.sin(t*2.46)];
  const rings=small?6:10;
  trunkLoft(p,Array.from({length:rings+1},(_,i)=>[...pos(i/rings),.362-.139*i/rings]),small?6:8,false);
  const root=pos(1);
  for(let i=0;i<17;i++){
    let a=i*2.4,L=3.47+r()*2;
    let c=pick(variant?[0xeafffe,0xd4f8c1,0x93dbdb,0xb0f3cb]:[0xb9c985,0xcdffd3,0x8ccab8,0xb0e4bd],r);
    leafStrip(sh,root,a,L,.76+r()*.68,2.99-i*.39,.91+r()*.81,.44,c,0,small?3:5,r()*.42-.21)
  }
  for(let i=0;i<6;i++)lump(p,0x886e46,root[0]+.235*cos(i),h-.43+r()*.31,root[2]+.26*sin(i),.186,.25,.18);
  mesh(p,sh.geo(),leaf);return bake(p,true)
}
function understory(r,kind,small){
  let p=group(),sh=new Shape(),fans=kind===3,grass=kind===1;
  const columns=grass?9:fans?11:13;
  for(let i=0;i<columns;i++){
    let hue=pick([0xa7eadb,0xa3e9d1,0xb9ea7a,0xc3e660,0xcffeea,0xe5fc87],r);
    let j=i/columns,height=grass?.71:(fans?1.13:2.25);
    let length=grass?.46:(fans?1.67:2.09);
    leafStrip(sh,[r()*.16,0,r()*.16],i*2.4,length*(.32+.74*j),grass?.053:fans?.19:.23+r()*.26,
      height*(1.06-j*.924),height*(.18+r()*.22),.39,hue,fans?3:2,grass?1:small?2:fans?3:4,(r()-.5)*1.6)
  }
  if(kind===4)for(let i=0;i<4;i++){
    const x=.88*cos(i*3.25),z=.57*sin(i*3.25),h=1.23+r()*.86;
    tube(p,0x6c9242,[0,0,0],[x,h,z],.024,.019,4);
    for(let j=0;j<7;j++){
      let a=j*PI+i*1.49;
      if(!small||j%2===0)lump(p,j>4?0xf6ab31:0xe04a21,x+.069*cos(a),h+.092*j,z+.069*sin(a),.177,.058,.068).rotation.set(0,-a,.593,'YXZ')
    }
  }
  mesh(p,sh.geo(),leaf);return bake(p,true)
}
function hardwood(r,small){
  const p=group(),sh=new Shape(),bark=0x826f53;
  for(let i=0;i<7;i++){
    let a=PI*2*i/7;
    tube(p,bark,[3.56*cos(a),-.66,3.56*sin(a)],[.36*cos(a),3.43,.36*sin(a)],.39,.29,5)
  }
  let trunk=[[0,-2,0],[.69,4.7,-.21],[-.28,8.3,-.73],[-.86,12.43,-1.38]];
  trunkLoft(p,[ [0,-2,0,1.91],[.1,.49,-.072,1.38],[.42,2.215,-.175,1.11],[...trunk[1],.98],[...trunk[2],.64],[...trunk[3],.29] ],small?8:13,true);
  for(let j=0;j<11;j++){
    let a=j*2.41,h=9.73+r()*5.1,reach=3.5+r()*1.91;
    let pt=[reach*cos(a),h,reach*sin(a)],bend=[pt[0]*.66,h-2.26,pt[2]*.68];
    if(small)tube(p,bark,trunk[j%2?1:2],pt,.44,.085,4);
    else{tube(p,bark,trunk[j%2?1:2],bend,.476,.193,5);tube(p,bark,bend,pt,.215,.092,5)}
    for(let i=0;i<9;i++){
      let angle=i*2.39+a,L=2.98+r()*2.49;
      let tint=pick([0x91dfc4,0x9ada99,0x98dd78,0x6aad7d,0x78b565],r);
      let spread=1.82+r()*.7,twist=(r()-.5)*2.4;
      if(!small||i%3!==2)leafStrip(sh,pt,angle,L,small?spread*1.19:spread,-1.96+i*.561,.74,.48,tint,1,small?1:2,twist)
    }
  }
  mesh(p,sh.geo(),leaf);return bake(p,true)
}
function vine(r){
  let p=group(),sh=new Shape();
  for(let i=0;i<8;i++){
    let x=r()*3-1.5,z=r()*.49,h=1+r()**2*4.4;
    tube(p,0x5a722e,[x,0,z],[x,-h,z-.3],.029,.012,4);
    for(let j=0;j<h*3;j++){
      let t=j/(h*3),a=(j%2?1:-1)*r()*.67+j*PI;
      let length=(1.3-t)*(.25+.19*r());
      leafStrip(sh,[x,-h*t,z-.3*t],a,length,.12,-.24,.048,.25,j%2?0xaae990:0x9cd8ad,2,1,.86)
    }
  }
  mesh(p,sh.geo(),leaf);return bake(p,true)
}
function karst(r){
  let p=group(),sh=new Shape(),count=17,prev;
  const strata=Array.from({length:count},(_,j)=>{
    let a=2*PI*j/count;
    return [(1+r()*.24)*cos(a),r()*.06,(1+r()*.18)*sin(a),r()]
  });
  for(let j=0;j<11;j++){
    let y=[-1,-.78,-.62,-.53,-.47,-.313,-.297,-.22,-.088,.017,.035][j];
    let w=[1.14,1.09,1.12,1.07,1.02,.96,.99,.92,.85,.66,.02][j];
    let pts=strata.map(([a,b,c])=>[a*w*(1+r()*.11),y+b,c*w*(1+r()*.13)]);
    if(prev){
      for(let k=0;k<count;k++){
        let k2=(k+1)%count;
        let c0=color(0x635a50).lerp(color(0xaa9679),strata[k][3]);
        if(j===3||j===6)c0.multiplyScalar(.65);
        if(j>=9)c0=color(pick([0x43813f,0x557632,0x517b48],r));
        let c1=c0.clone().multiplyScalar(j<3?.58:.78);
        sh.quad(prev[k2],prev[k],pts[k],pts[k2],[c1,c1,c0,c0])
      }
    }
    prev=pts
  }
  mesh(p,sh.geo(),leaf);return bake(p,true)
}
// Distant palms are folded foliage cards, instanced as a single crown on
// each summit. Only roadside trees carry individual branches and leaflets.
function canopyCrest(small){
  const p=group(),sh=new Shape(),r=random(9323);
  for(let j=0;j<(small?13:27);j++){
    const a=j*2.399,k=.82*Math.sqrt(r()),x=k*sin(a),z=k*cos(a);
    const tint=pick([0x7cb453,0x76caa3,0x99dd73,0x83c867],r);
    const h=.49+r()*.66;
    for(let n=0;n<3;n++){
      const w=(.19+r()*.21)*(small?1.25:1);
      leafStrip(sh,[x,-.35,z],a+n*2.093,.16,w,h,.34,.2,tint,1,1,.36)
    }
  }
  mesh(p,sh.geo(),leaf);return bake(p,true)
}
export function naturalKit(small){
  let r=random(37683),rubble=group();
  for(let i=0;i<14;i++){
    let w=.08+r()**2*.57;
    lump(rubble,pick([0x625b44,0x94835c,0x585e44,0x6f7c40],r),r()*1.3,.25*w,r()*4,w,.83*w,1.07*w,i%3||small?0:1).rotation.y=r()*2
  }
  const turf=group();
  lump(turf,0x62703f,0,-1.69,0,5.66,1.91,6.23,1);
  for(let i=0;i<8;i++){
    let x=r()*6-3,z=r()*7-3.5;
    lump(turf,pick([0x4f6b37,0x567644,0x367433],r),x,-.4,z,1.96,1,2,small?0:1)
  }
  return {crown:canopyCrest(small),palm:palm(r,0,small),palm2:palm(r,1,small),bush:understory(r,4,small),plant:understory(r,2,small),grass:understory(r,1,small),
   fern:understory(r,3,small),vine:vine(r),cliff:karst(r),tree:hardwood(r,small),rubble:bake(rubble,true),turf:bake(turf,true)}
}
