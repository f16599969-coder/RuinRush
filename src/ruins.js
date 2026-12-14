import * as T from 'three';
import {random,PI,sin,cos} from './race.js';
import {box,chunk,group,bake,bright,gray,mat,mesh,tube,lump,color,Shape,flat,leaf,tex,grain,panel,sticker,labelTexture} from './art.js';
const rock=0x80796a,sand=0xb2a17d,light=0xd5c291,shadow=0x464942,deep=0x223936,rich=0xcf8e39,gold=0xefba63,teal=0x3c8074,moss=0x5d7738;
const sunlit=0xc6a166,jade=bright(0x5fe3df),ruby=bright(0xff592e);
let rng=random(333);
const stones=[0x807967,0x897a60,0x887e6a,0x958367,0xa09172];
const stone=()=>stones[Math.floor(rng()*5)];
function plate(p,x,y,z,w,h,d,c,b=.115){
  const stone=chunk(p,x,y,z,w,h,d,c,b),g=stone.geometry,pos=g.attributes.position;
  // Move coincident vertices together so the eroded bevels never open up at an edge.
  const wear=Math.min(.067,b*.42,w*.078,h*.078,d*.078);
  for(let i=0;i<pos.count;i++){
    const a=pos.getX(i),u=pos.getY(i),v=pos.getZ(i);
    const f=sin(a*27.8+u*13.4+v*37.12+x+y*5-z);
    pos.setXYZ(i,a+wear*f,u+wear*cos(f*4.67),v+wear*sin(5.6*f))
  }
  g.computeVertexNormals();
  return stone
}
function jewel(p,x,y,z,s,c){
  box(p,deep,x,y,z,s*1.38,s*1.38,s*.35).rotation.z=.785;
  box(p,rich,x,y,z+s*.19,s*1.21,s*1.21,s*.33).rotation.z=.785;
  box(p,c,x,y,z+s*.36,s*.78,s*.78,s*.18).rotation.z=.785
}
function wheel(p,x,y,z,S){
  let a=group(p);a.position.set(x,y,z);a.scale.setScalar(S);
  for(let [i,r,c] of [[0,1.035,deep],[1,.966,gold],[2,.84,rich],[3,.68,deep],[4,.53,gold],[5,.445,teal]]){
    tube(a,c,[0,0,i*.072-.1],[0,0,i*.072+.045],r,r,16)
  }
  for(let i=0;i<12;i++){
    let b=i*PI/6;
    box(a,i%3?gold:sunlit,.951*sin(b),.951*cos(b),.21,.152,i%3?.33:.66,.13).rotation.z=-b
  }
  jewel(a,0,0,.409,.32,sunlit)
}
// Meridian rings give the guardian a continuous forehead, hollows, nose, carved mouth
// and cheeks. Vertex colors bake shadow into the undercuts even on low shadow settings.
function carvedFace(p){
  const shape=new Shape();
  const levels=[
    [7.04,1.44,1.28,.02],[7.19,1.71,1.68,.26],[7.38,1.91,1.81,.31],
    [7.63,2.01,1.86,.24],[7.94,2.14,1.87,.25],[8.36,2.26,1.95,.31],
    [8.87,2.38,2.05,.25],[9.23,2.43,2.21,.12],[9.61,2.41,2.06,.06],
    [9.79,2.39,2.09,.03],[10.11,2.42,2.19,.12],[10.44,2.37,2.22,.14],
    [10.83,2.32,2.01,.12],[11.43,2.01,1.94,.12]
  ];
  const signed=(f,power)=>Math.sign(f)*Math.abs(f)**power;
  let prev;
  const circle=36;
  for(const [y,width,depth,offset] of levels){
    const ring=[];
    for(let n=0;n<circle;n++){
      let a=n*PI*2/circle,u=signed(sin(a),.76),v=signed(cos(a),.59),x=width*u,z=offset+depth*v;
      const eye=Math.exp(-((Math.abs(x)-1.09)**2/.78+(y-9.81)**2/.17))*Math.max(0,v);
      const temple=Math.exp(-((Math.abs(x)-1.72)**2/.31+(y-8.61)**2/.54))*Math.max(0,v);
      z-=.29*eye+.148*temple;
      const albedo=color(0xaea58d).multiplyScalar((.86+.13*rng())*(1-eye*.73)*(.77+.23*Math.max(0,v)));
      ring.push({xyz:[x,y,z],albedo})
    }
    if(prev)for(let i=0;i<circle;i++){
      const j=(i+1)%circle,a=prev[i],b=prev[j],c=ring[j],d=ring[i];
      shape.quad(a.xyz,b.xyz,c.xyz,d.xyz,[a.albedo,b.albedo,c.albedo,d.albedo])
    }
    prev=ring
  }
  mesh(p,shape.geo(),gray);
  const carve=(x,y,z,w,h,d,c,angle=0,detail=1)=>{
    const piece=lump(p,c,x,y,z,w,h,d,detail);piece.rotation.z=angle;return piece
  };
  carve(0,7.64,1.995,1.16,.346,.245,0x948970,0,2);
  carve(0,8.118,2.22,1.414,.233,.327,0x38362e,0,2);
  carve(0,7.986,2.344,1.144,.158,.317,0xb5ac8f,0,2);
  carve(0,8.091,2.379,1.184,.063,.288,0x302e20);
  carve(0,9.56,2.149,.39,.94,.557,0xb7ac95,0,2);
  carve(0,8.93,2.57,.593,.372,.544,0xb3ac94,0,2);
  for(let s of [-1,1]){
    carve(s*.526,8.266,2.326,.773,.177,.326,0xb2a893,-s*.119,2);
    carve(s*.477,8.794,2.49,.371,.234,.414,0x9c957e,s*.22,2);
    carve(s*.407,8.66,2.762,.191,.076,.13,0x292c25,-s*.13);
    carve(s*1.114,9.77,1.962,.915,.377,.496,0x35372f,s*.093,2);
    carve(s*1.135,9.764,2.297,.662,.133,.24,0x1e675e,s*.117);
    carve(s*1.135,9.757,2.412,.53,.076,.16,jade,s*.113);
    carve(s*1.08,9.595,2.246,.807,.132,.25,0x948b70,s*.081,2);
    carve(s*1.12,10.004,2.307,.881,.193,.276,0x807761,s*.081,2);
    plate(p,s*1.134,10.312,2.136,2.016,.489,1.214,0xa99e83,.195).rotation.z=s*.19;
    plate(p,s*1.942,10.371,1.97,.691,.42,.831,0xa4967b,.142).rotation.z=-s*.18;
    const slash=(x,y,z,w,h,c,a)=>plate(p,s*x,y,z,w,h,.094,c,.026).rotation.z=a*s;
    slash(1.24,9.177,2.153,.859,.093,rich,.42);
    slash(1.34,9.04,2.115,.678,.107,teal,.42);
    slash(1.615,8.657,1.989,.136,1.16,shadow,.29);
    for(let n=0;n<5;n++){
      const y=10.234+n*.19;
      slash(1.21+n*.108,y,2.747,.089,.264,shadow,-.68)
    }
    // Inset ear pendants and deep grooves along the jaw enrich the
    // silhouette when the camera passes just below the guardian.
    for(let n=0;n<3;n++){
      let x=1.84-n*.127;
      slash(x,8.584,1.929+.061*n,.057,.73-.083*n,n===0?teal:0x645c48,.32);
      carve(s*x,8.216,1.91+n*.065,.12,.115,.12,gold)
    }
    jewel(p,s*1.925,9.55,2.287,.151,teal);
    tube(p,0x705331,[s*2.325,8.48,1.96],[s*2.206,7.49,1.99],.055,.061,7);
    tube(p,0xb78648,[s*2.587,8.37,1.96],[s*2.489,7.35,1.99],.046,.067,7);
    jewel(p,s*2.207,7.515,1.987,.243,rich);
    jewel(p,s*2.488,7.32,1.987,.209,teal)
  }
  // Twisted bronze band against a dark undercut of the crown.
  for(let j=-4;j<=4;j++){
    if(!j)continue;
    const k=Math.abs(j);
    box(p,rich,j*.476,10.745,2.277,.294,.212,.145).rotation.z=.722;
    box(p,teal,j*.476,10.74,2.369,.149,.134,.087).rotation.z=.722;
    if(k>1)tube(p,0x846436,[j*.476,10.679,2.293],[j*.476,10.455,2.308],.029,.053,5)
  }
}
function guardian(){
  const p=group();
  plate(p,0,-1,0,9,2.5,6,rock,.31);
  for(let i=0;i<4;i++)plate(p,0,.41+i*.48,0,8.83-i*.53,.49,5.94-i*.39,i%2?rock:sand);
  plate(p,0,4.74,-.21,5.45,5.05,3.42,rock,.7);
  plate(p,0,6.19,.09,6.55,1.89,3.71,stone(),.48);
  plate(p,0,6.84,-.15,5.27,.59,4.1,deep);
  plate(p,0,7.03,-.14,5.25,.21,4.14,rich);
  carvedFace(p);
  plate(p,0,10.969,.03,5.16,1.03,4.19,deep);
  plate(p,0,11.321,.04,5.68,.32,4.222,rich);
  plate(p,0,11.624,.08,6.07,.38,4.11,light);
  for(let s of [-1,1]){
    plate(p,s*2.901,5.11,.49,1.68,3.6,3.022,stone(),.28);
    plate(p,s*2.956,4.49,.88,1.92,.7,3.26,deep);
    plate(p,s*2.968,4.36,.89,1.99,.22,3.396,rich);
    plate(p,s*2.38,3.19,1.47,2.41,1.62,3.36,sand,.29);
    for(let j=0;j<4;j++)plate(p,s*(1.654+j*.47),3.03,3.204,.431,1.25,.59,stone());
    for(let i=0;i<8;i++){
      const angle=i*.178;
      const x=s*2.52*cos(angle),y=6.91-1.33*sin(angle);
      plate(p,x,y,2.03,.392,.446,.34,i%2?teal:rich,.038).rotation.z=s*(.72-angle*.412);
      box(p,gold,x,y,2.22,.174,.163,.108).rotation.z=s*.783
    }
    jewel(p,s*2.863,6.03,2.011,.64,teal);
    plate(p,s*2.519,9.174,.366,.864,2.916,2.1,shadow);
    wheel(p,s*2.51,9.141,1.695,.729);
    tube(p,rich,[s*2.56,8.63,1.71],[s*2.61,7.11,1.44],.12,.23,7);
    for(let j=0;j<4;j++){
      let h=3.47-j*.436;
      plate(p,s*(.77+j*.817),11.29+h/2,.122,.825,h,1.99,j%2?sand:rock,.209).rotation.z=-s*(.199+j*.129);
      plate(p,s*(.831+j*.921),11.53+h*.57,1.154,.52,h*.79,.15,j===1?rich:teal).rotation.z=-s*(.199+j*.129)
    }
    for(let j=0;j<4;j++)jewel(p,s*(1.073+j*.416),10.945,2.216,.201,j%2?light:gold);
    for(let j=0;j<19;j++){
      let y=j%3===0?11.9:j%3===1?7.26:4.23;
      lump(p,moss,s*(1.87+rng()*1.39),y,.7+rng()*1.4,.46,.25,.43)
    }
  }
  plate(p,0,13.178,0,1.074,4.26,2.35,stone());
  wheel(p,0,11.728,2.108,1.173);wheel(p,0,5.019,2.024,1.124);
  return bake(p,true)
}
function column(){
  let p=group();
  for(let [w,h,y,c] of [[2.56,.63,.1,rock],[2.19,.43,.628,sand],[1.855,.37,1.001,shadow],[1.941,.17,1.236,rich],
    [1.684,4.661,3.617,rock],[1.829,.355,5.935,rich],[2.049,.59,6.211,deep],[2.313,.42,6.705,sand],[2.577,.292,7.031,light]]){
      plate(p,0,y,0,w,h,w,c)
  }
  for(let s of [-1,1]){
    box(p,shadow,.845*s,3.519,0,.08,3.991,.85);
    box(p,teal,.899*s,3.619,0,.044,3.94,.23);
    box(p,shadow,s*.617,3.583,.848,.166,4.35,.07);
    plate(p,s*.518,3.49,.872,.204,3.909,.162,sand)
  }
  for(let i=0;i<3;i++)jewel(p,0,2.33+i*1.094,.876,.425,i===1?jade:gold);
  for(let i=0;i<9;i++)box(p,i%2?gold:teal,(i-4)*.22,6.276,1.044,.179,.266,.077).rotation.z=.69;
  return bake(p,true)
}
function arch(){
  let p=group(),col=column();
  for(let side of [-1,1]){
    let tower=col.clone();p.add(tower);tower.scale.set(1.36,1.335,1.36);tower.position.x=side*7.831;
    for(let i=0;i<3;i++)plate(p,side*(7.345-.47*i),8.016+.473*i,0,3.209,.532,2.429,stone());
  }
  for(let j=0;j<11;j++){
    plate(p,(j-5)*1.808,10.15,0,1.8,1.316,3.031,stone(),.082);
    if(j!==5)jewel(p,(j-5)*1.787,10.192,1.539,.47,j%2?teal:gold)
  }
  plate(p,0,9.431,0,18.981,.265,3.421,rich);
  plate(p,0,11.005,0,20.731,.544,3.517,sand);
  plate(p,0,11.41,0,20.221,.267,3.007,deep);
  for(let j=0;j<4;j++)plate(p,0,11.971+j*.665,0,10.24-j*2.037,.728,2.21,j%2?sand:rock);
  wheel(p,0,10.872,1.874,1.866);
  for(let j=0;j<15;j++)lump(p,moss,(rng()-.5)*19,11.601,.972*rng(),.49+rng()*.918,.371,.699);
  return bake(p,true)
}
function shrine(){
  const p=group();
  for(let i=0;i<10;i++){
    const w=60-i*3.87;
    plate(p,0,i*2.167-1.66,0,w,2.151,w*.731,i%2?sand:rock,.27);
    plate(p,0,i*2.167-.551,0,w+1.01,.317,w*.731+.96,i%2?rich:gold,.072)
  }
  for(let k=0;k<31;k++)
    box(p,k%2?light:sand,0,.575*k-1.22,29.931-.726*k,8,.66,2.65);
  for(let side of [-1,1]){
    box(p,rich,side*4.718,7.914,18.57,1.379,1.019,30.55).rotation.x=.681;
    const c=column();c.scale.setScalar(1.494);c.position.set(side*6.434,17.999,6.371);p.add(c)
  }
  plate(p,0,21.399,0,17.33,10.899,12.956,rich);
  box(p,deep,0,21.174,6.599,7.056,10.814,.517);
  for(let i=0;i<8;i++){
    let w=24-i*2.937;
    plate(p,0,27.932+i*1.312,0,w,1.259,w*.824,i%2?gold:rich,.17)
  }
  wheel(p,0,28.551,9.946,3.457);
  // A second vertical aureole above the pyramid is legible through the mist
  // from the far side of the span. Its real open spaces frame the sky.
  const halo=bright(0xffdd77),heart=bright(0xffffc2);
  for(const side of [-1,1]){
    for(const x of [12.6,19.3,25.1]){
      const u=group(p);u.position.set(side*x,3.47,2.2);
      const h=22-x*.48;
      plate(u,0,h*.5,0,3.89,h,4,shadow,.21);
      for(let n=0;n<5;n++){
        const d=5.5-n*1.08;
        plate(u,0,h+.85*n,0,d,.86,d,n%2?gold:rich,.092)
      }
      box(u,halo,0,h*.77,2.049,.412,h*.48,.144);
      jewel(u,0,h-1.55,2.17,1.163,teal)
    }
    for(let i=0;i<12;i++)plate(p,side*(6.34+i*.96),17.4-i*.63,7.3+i*.61,.814,2.03,.73,i%2?gold:rich);
    for(let j=0;j<6;j++){
      const x=side*(3.93+.58*j);
      plate(p,x,22.45,6.27,.41,9.77,1.25,j%2?rich:gold);
    }
  }
  const disk=group(p);disk.position.set(0,40,0);
  for(const [r,t,c] of [[5.44,.29,gold],[5.09,.09,halo],[3.8,.44,rich],[3.42,.085,heart],[1.4,.38,gold]]){
    mesh(disk,new T.TorusGeometry(r,t,5,56),c)
  }
  for(let j=0;j<32;j++){
    const spoke=group(disk);
    spoke.rotation.z=j*Math.PI/16;
    box(spoke,j%4?gold:halo,0,6,0,.33,j%4?1.571:3.9,.348);
    if(j%2===0)box(spoke,gold,0,2.67,0,.327,1.89,.414)
  }
  jewel(disk,0,0,0,1.249,heart);
  return bake(p,true)
}
function bollard(){
  let p=group();
  plate(p,0,.118,0,.963,.385,1.395,sand,.084);
  plate(p,0,.48,0,.807,.418,1.244,deep,.079);
  plate(p,0,.79,0,.952,.218,1.349,stone(),.082);
  for(let s of [-1,1])box(p,gold,0,.493,s*.636,.51,.155,.078);
  return bake(p,true)
}
function bridge(){
  let p=group();
  for(let i=0;i<5;i++)plate(p,0,-1.21-i*.73,0,12.895-i*1.338,.713,4.992,i%2?rock:sand);
  // Axis Y remains buried below the river even on the highest landing,
  // where the capital is only 66% of its standard width and scale.
  plate(p,0,-64.644,0,5.984,120.712,4.862,rock,.427);
  for(let side of [-1,1]){
    box(p,shadow,side*3,-26.7,0,.316,41.76,2.679);
    box(p,rich,side*3.177,-22.6,0,.119,34.179,.645);
    let a=group(p);a.rotation.y=PI*.5*side;a.position.set(side*3.172,-7.67,0);jewel(a,0,0,0,1.963,teal)
  }
  return bake(p,true)
}
function hazardSkin(){
  return tex(512,140,(g,w,h)=>{
    g.fillStyle='#1d232a';g.fillRect(0,0,w,h);
    for(let i=-1;i<6;i++){
      g.fillStyle='#ff641f';g.beginPath();g.moveTo(i*104,133);g.lineTo(i*104+56,133);g.lineTo(i*104+124,7);g.lineTo(i*104+68,7);g.fill()
    }
    g.fillStyle='#fbcc85';g.fillRect(0,0,w,6);g.fillRect(0,h-6,w,6);
    grain(g,w,h,40)
  })
}
const warning=new T.MeshLambertMaterial({map:hazardSkin()});
export function obstacleKit(){
  let block=group();
  plate(block,0,.522,0,2.94,1.251,1.749,rock,.171);
  plate(block,0,1.228,0,2.675,.375,1.551,sand);
  // The sign planes clear even the most protruding chipped stone edge.
  panel(block,warning,0,.695,.931,2.761,.634);
  for(let s of [-1,1]){
    box(block,ruby,1.103*s,1.446,0,.323,.121,.683);
    box(block,deep,s*1.142,1.019,0,.261,1.013,1.684)
  }
  // Red marked lane blockers rise above the short hop.
  plate(block,0,2.096,0,2.81,1.36,1.61,rock,.168);
  plate(block,0,2.842,0,2.99,.287,1.715,sand,.091);
  plate(block,0,2.122,.805,2.585,1.12,.1,deep);
  panel(block,warning,0,2.126,.903,2.458,.653);
  for(let y of [.695,2.126]){
    for(let side of [-1,1]){
      let z=y>1?.935:.967;
      for(let h of [-.235,.235])tube(block,shadow,[side*1.118,y+h,z-.056],[side*1.118,y+h,z],.042,.035,6)
    }
  }
  for(let s of [-1,1])box(block,ruby,1.086*s,2.924,0,.263,.216,1.158);
  let ball=group();
  let geom=new T.IcosahedronGeometry(1.633,1),pos=geom.attributes.position;
  for(let i=0;i<pos.count;i++){
    let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),r=1+sin(x*31+y*47-z*7)*.12;
    pos.setXYZ(i,x*r,y*r,z*r)
  }
  geom.computeVertexNormals();mesh(ball,geom,rock);
  for(let j=0;j<3;j++){
    let m=mesh(ball,new T.TorusGeometry(1.571,.079,5,17),j?rich:shadow);
    m.rotation.set(.45+j,1.71*j,0)
  }
  let pillar=column();pillar.scale.y=.92;
  const shadeHaz=bright(0xff5216);
  for(let i=0;i<3;i++)box(pillar,shadeHaz,0,1.62+i*1.776,1.09,1.54,.154,.142);
  return {block:bake(block,true),rock:bake(ball,true),pillar:bake(pillar,true)}
}
export function ruinsKit(){
  let p=group();
  for(let i=0;i<3;i++){
    for(let j=0;j<5;j++)plate(p,(j-2)*2.228+(i%2)*.71,i*1.117-.129,0,2.209,1.101,2.56,stone())
  }
  for(let i=0;i<7;i++)lump(p,moss,(rng()-.5)*10,2.949,.381,1.209,.424,.978);
  return {statue:guardian(),column:column(),gate:arch(),post:bollard(),wall:bake(p,true),shrine:shrine(),pier:bridge()}
}
