import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {PI,cos,sin,random,clamp} from './race.js';
export const V=(...p)=>new T.Vector3(...p);
export const color=c=>new T.Color(c);
export const group=(p)=>{let o=new T.Group();if(p)p.add(o);return o};
export const gray=new T.MeshLambertMaterial({vertexColors:true});
export const leaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
export const flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const cube=new T.BoxGeometry(),disc=new T.PlaneGeometry(),ico=new T.IcosahedronGeometry(1,0);
const palette=new Map();
export function mat(c,shine=0,metal=0){
  if(c?.isMaterial)return c;
  let key=c+'|'+shine+'|'+metal;
  if(palette.has(key))return palette.get(key);
  let m=shine?new T.MeshStandardMaterial({color:c,metalness:metal,roughness:1-shine}):new T.MeshLambertMaterial({color:c});
  palette.set(key,m);return m
}
export const bright=(c,opt={})=>new T.MeshBasicMaterial({color:c,...opt});
export const paint=(c,r=.36,m=.25)=>mat(c,1-r,m);
export function mesh(p,g,m,x=0,y=0,z=0,cast=true){
  let o=new T.Mesh(g,mat(m));if(p)p.add(o);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;return o
}
export function box(p,c,x,y,z,w,h,d,b=0){
  if(b)return mesh(p,new RoundedBoxGeometry(w,h,d,1,Math.min(w/2,h/2,d/2,b)),c,x,y,z);
  let o=mesh(p,cube,c,x,y,z);o.scale.set(w,h,d);return o
}
export function panel(p,c,x,y,z,w,h,rx=0,ry=0,rz=0){
  let o=mesh(p,disc,c,x,y,z,false);o.scale.set(w,h,1);o.rotation.set(rx,ry,rz,'YXZ');return o
}
export function tube(p,c,a,b,r,r2=r,n=8){
  let v=V(...a),w=V(...b),axis=w.clone().sub(v);
  let o=mesh(p,new T.CylinderGeometry(r2,r,axis.length(),n),c);
  o.position.lerpVectors(v,w,.5);o.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());return o
}
export function lump(p,c,x,y,z,w,h,d,detail=0){
  let o=mesh(p,detail?new T.IcosahedronGeometry(1,detail):ico,c,x,y,z);
  o.scale.set(w,h,d);return o
}
export function tex(w,h,fn,repeat=false){
  let c=document.createElement('canvas');c.width=w;c.height=h;
  fn(c.getContext('2d'),w,h);
  let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;return t
}
export function labelTexture(str,w=512,h=128,ink='#ffffff',bg=null,font='900 italic'){
  return tex(w,h,g=>{if(bg){g.fillStyle=bg;g.fillRect(0,0,w,h)}
    g.fillStyle=ink;g.font=font+' '+h+'px "Arial Black",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';
    let metrics=g.measureText(str);g.translate(w*.5,h*.55);g.scale(w*.94/metrics.width,1.16);g.fillText(str,0,0)})
}
export function sticker(map,basic=false){return new (basic?T.MeshBasicMaterial:T.MeshLambertMaterial)({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})}
export function radial(center='rgba(255,255,255,.9)',mid='rgba(255,255,255,.32)'){
  return tex(128,128,g=>{let grd=g.createRadialGradient(64,64,0,64,64,64);grd.addColorStop(0,center);grd.addColorStop(.44,mid);grd.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=grd;g.fillRect(0,0,128,128)})
}
export const haloMap=radial(),contactMap=radial('rgba(255,255,255,1)','rgba(255,255,255,.78)');
export const shade=bright(0x17202a,{transparent:true,opacity:.78,map:contactMap,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
export function glow(p,c,x,y,z,w,h,opacity=.6){
  let o=new T.Sprite(new T.SpriteMaterial({map:haloMap,color:c,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}));o.position.set(x,y,z);o.scale.set(w,h,1);p.add(o);return o
}
// Merge static assemblies once. Components with moving joints stay outside the bake group.
export function bake(root,asColor=false){
  root.updateMatrixWorld(true);
  const inv=root.matrixWorld.clone().invert(),groups=new Map();
  root.traverse(o=>{
    if(!o.isMesh)return;
    let orig=o.material,m=asColor&&!orig.map&&!orig.transparent&&!orig.vertexColors?(orig.isMeshBasicMaterial?flat:gray):orig;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    g.clearGroups();
    const n=g.attributes.position.count;
    if(asColor&&m.vertexColors&&!g.attributes.color){
      let a=new Float32Array(n*3);for(let i=0;i<n;i++)orig.color.toArray(a,3*i);
      g.setAttribute('color',new T.BufferAttribute(a,3))
    }
    if(!m.vertexColors)g.deleteAttribute('color');
    if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));
    if(!groups.has(m))groups.set(m,[]);groups.get(m).push(g)
  });
  root.clear();
  for(let [m,gs] of groups){
    let g=mergeGeometries(gs);
    mesh(root,g,m,0,0,0,!m.transparent&&!m.isMeshBasicMaterial)
  }
  return root
}
export class Shape{
  constructor(){this.pos=[];this.col=[];this.uv=[]}
  tri(a,b,c,t,ta=[0,0],tb=[1,0],tc=[1,1]){
    this.pos.push(...a,...b,...c);this.uv.push(...ta,...tb,...tc);
    for(let i=0;i<3;i++){let co=Array.isArray(t)?t[i]:t;
      if(!co.isColor)co=color(co);this.col.push(co.r,co.g,co.b)}
  }
  quad(a,b,c,d,t,uv=[[0,0],[1,0],[1,1],[0,1]]){
    let cs=Array.isArray(t)?t:[t,t,t,t];
    this.tri(a,b,c,cs.slice(0,3),uv[0],uv[1],uv[2]);this.tri(a,c,d,[cs[0],cs[2],cs[3]],uv[0],uv[2],uv[3])
  }
  geo(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.computeVertexNormals();return g
  }
}
export function chunk(p,x,y,z,w,h,d,col,bevel=.12){
  // Flat chamfered ends without subdividing broad faces.
  let shape=new Shape(),c=color(col),r=Math.min(w*.35,d*.35,h*.35,bevel);
  function ring(dx,dy,dz,b){
    return [[-dx+b,dy,dz],[dx-b,dy,dz],[dx,dy,dz-b],[dx,dy,-dz+b],[dx-b,dy,-dz],[-dx+b,dy,-dz],[-dx,dy,-dz+b],[-dx,dy,dz-b]]
  }
  let W=w/2,H=h/2,D=d/2;
  let bands=[ring(W-r,-H,D-r,r*.62),ring(W,-H+r,D,r),ring(W,H-r,D,r),ring(W-r,H,D-r,r*.62)];
  for(let i=0;i<8;i++){
    let j=(i+1)%8;
    for(let k=0;k<3;k++){
      let a=bands[k],b=bands[k+1],C=c.clone().multiplyScalar(k===0?.61:k===2?1.15:1);
      shape.quad(a[i],a[j],b[j],b[i],C)
    }
    shape.tri([0,H,0],bands[3][i],bands[3][j],c);
    shape.tri([0,-H,0],bands[0][j],bands[0][i],c)
  }
  return mesh(p,shape.geo(),gray,x,y,z)
}
export function grain(g,w,h,amount,seed=12){
  let rng=random(seed),p=g.getImageData(0,0,w,h),d=p.data;
  for(let i=0;i<d.length;i+=4){let t=(rng()-.5)*amount;d[i]+=t;d[i+1]+=t;d[i+2]+=t}
  g.putImageData(p,0,0)
}
export function envMap(){
  let t=tex(512,256,(g,w,h)=>{
    let l=g.createLinearGradient(0,0,0,h);
    [[0,'#aedfff'],[.34,'#c8f2ff'],[.45,'#fff7d4'],[.47,'#344b51'],[.56,'#1f3936'],[.68,'#827668'],[1,'#685342']].forEach(([t,c])=>l.addColorStop(t,c));
    g.fillStyle=l;g.fillRect(0,0,w,h);
    let r=random(723);for(let i=0;i<100;i++){g.fillStyle=r()<.8?'#274536':'#304124';g.fillRect(r()*w,70+r()*60,4+r()*21,30+r()*42)}
    g.fillStyle='#fff9e3';g.fillRect(120,43,59,48);g.fillRect(405,33,35,72);
  });t.mapping=T.EquirectangularReflectionMapping;return t
}
