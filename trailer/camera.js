import * as T from 'three';
import {mix,smooth,sin,cos,point,ground,surface} from '../src/race.js';
const V=(...a)=>new T.Vector3(...a),Y=V(0,1,0);
export function shoot({camera,car,g,s,a,hemi,rim,renderer},cut,p){
 const id=cut.id, k=smooth(0,1,p), L=(u,v)=>mix(u,v,p), Q=(u,v)=>mix(u,v,k);
 const base=car.root.position,b=car.root.quaternion;
 const pose=(v,lock)=>V(...v).applyQuaternion(lock?b:new T.Quaternion().setFromAxisAngle(Y,-a)).add(base);
 function world(cam,target,fov,tilt=0,shift=0,elev=0){
  camera.clearViewOffset();
  camera.position.copy(cam);camera.lookAt(target);camera.fov=fov;
  camera.rotateZ(tilt*Math.PI/180);
  if(shift||elev)camera.setViewOffset(innerWidth,innerHeight,shift*innerWidth,elev*innerHeight,innerWidth,innerHeight);
 }
 function track(cam,target,fov,tilt=0,lock=false,dx=0,dy=0){
   world(pose(cam,lock),pose(target,lock),fov,tilt,dx,dy)
 }
 function move(cam,target,fov,tilt,dx=0,dy=0){track(cam,target,fov,tilt,true,dx,dy)}
 function orbit(deg,r,h,y,fov,roll=0,shift=0,dy=0){
   const o=deg*Math.PI/180;
   track([sin(o)*r,h,cos(o)*r],[0,y,0],fov,roll,false,shift,dy)
 }
 const macro=['head','lamp','rim','wheel','decal','jet','spin','blaze','title'].includes(id);
 if(macro){rim.intensity=1.74;hemi.intensity*=1.11}
 switch(id){
  case 'head': {
    const d=1-smooth(0,.75,p);
    move([L(-1.96,-.8),.77+.15*d,-3.28-.33*d],[-.63,.822,-2.23],26,Q(-6,-2));
    renderer.toneMappingExposure=.51+.66*smooth(.1,.44,p);break}
  case 'lamp':
   move([L(1.45,.53),1.017,3.27],[.56,.947,2.28],30,L(3,1));break;
  case 'rim':
   move([2.14,L(.69,.33),L(-.8,-1.67)],[.95,.45,-1.475],39,L(2,-8));break;
  case 'hook':
   track([L(-3.42,-4.18),Q(.61,2.63),Q(4,7.31)],[0,.66,-.51],Q(41,51),Q(4,-2));break;
  case 'temple':
   track([Q(3.35,1.4),Q(1.22,.54),Q(-8.58,-5.77)],[0,1.44,0],L(47,40),L(4,0));break;
  case 'tow':
   track([L(1.31,-3.11),Q(.56,1.3),L(-5.77,-6.62)],[0,1.05,0],L(36,42),-2*p);break;
  case 'wheel':
   move([L(-2.41,-2.03),L(.248,.602),L(-2.61,-.24)],[-1,.47,-1.49],48,L(-7,2));break;
  case 'decal':
   move([2.85,.946,L(.68,-.57)],[1.01,.913,L(.09,-.15)],32,L(-6,-2));break;
  case 'jet':
   move([L(1.24,.4),Q(.41,.79),3.69+2.1*p*p],[.49,.623,2.30],Q(47,52),-3*(1-p));break;
  case 'gate':
   track([1.25-1.97*p,Q(2.1,3.92)-g.hop*.23,L(6.63,9.82)],[0,.55-g.hop*.31,-3.1],L(51,57),-2);break;
  case 'puddle':
   move([2.17,.3,2.9],[.94,.51,1.45],41,3);break;
  case 'swerve':
   break;
  case 'apex':
   track([-2.29,L(.82,1.6),5.37],[0,.72,-.47],45,L(0,5));break;
  case 'kick':
   track([L(2.79,.23),L(.76,1.62),L(5.21,6.72)],[0,.78,-.4],L(50,46),L(3,-4));break;
  case 'drift':
   track([L(-3.81,-3.33),L(6.03,8.25),5.5],[0,.3,-2.2],L(44,52),L(-4,-8));break;
  case 'back':
   track([L(-2.79,-.11),L(1.25,.93),L(6.6,5.4)],[0,.99,-.55],L(43,48),L(-5,3));break;
  case 'out':
   break;
  case 'hop':
   track([L(-3.24,-3.81),L(.72,2.02),4.49],[0,.77,-.27],L(49,53),L(1,4));break;
  case 'veil':
   track([.13,1.66,6.38],[0,1.58,-1.52],54,0);break;
  case 'falls':
   track([L(-2.65,.8),L(2.28,3.31),L(7.38,9.2)],[0,L(3.44,2.47),-4],L(58,62),L(-3,0));break;
  case 'rock':case 'column':break;
  case 'arc':
   track([L(1.62,2.66),L(4.7,1.44),L(8.22,6.01)],[0,1,-.72],Q(49,47),L(-2,6));break;
  case 'spin':
   move([-1.95,.38,L(2.95,1.11)],[-1,.46,1.4],47,-7);break;
  case 'cliff':
   track([L(-1.64,1.85),L(1.15,2.6),L(-6.11,-7.19)],[0,1,0],L(43,40),L(-4,5));break;
  case 'choose':break;
  case 'break':{
   const P=(d,x,h)=>{let v=V().copy(point(d,x,0,true));v.y=ground(d)+h;return v};
   world(P(L(954,972),L(-16,-21),L(11,4.5)),P(L(969,1006),0,1),L(48,59),L(0,-6));break}
  case 'blaze':
   track([L(2.05,.27),L(.59,1.52),L(4.64,5.62)],[0,.81,-.68],L(49,53),-2);break;
  case 'runup':break;
  case 'flight':
   orbit(Q(-42,-76),L(6.91,9.13),L(1.24,-.63),.78,L(42,38),L(4,-3),.04);break;
  case 'glide':
   orbit(L(-75,-32),L(11.2,16.16),L(1.49,6.67),L(.6,.3),L(38,43),L(-4,3),.095,-.021);break;
  case 'dock':
   track([L(-1.74,-.4),L(5.79,3.32),L(11.85,7.91)],[0,.72,-3.2],L(50,49),L(3,0));break;
  case 'slam':
   track([L(2.37,.9),.82+.14*sin(p*17)*Math.exp(-4*p)+Math.max(0,surface(Math.max(1047,s-L(5,6.1)),true)-surface(s,true)),L(5,6.1)],[0,.907,-.34],47,-2);break;
  case 'blast':
   track([L(-.67,1.5),L(1.41,2.22),L(5.8,7)],[0,1.72,-2.22],58,-1);break;
  case 'last':
   track([L(3.4,1.79),L(1.35,2.99),6.92],[0,1.46,-2.41],55,L(2,0));break;
  case 'finish':
   track([.3,1.71,6.57],[0,1.78,-1.4],56);break;
  case 'title':{
   const q=(.76-.195*p+.075*Math.exp(-8*p)),r=7.36+.32*p;
   track([sin(q)*r,L(1.29,1.47),cos(q)*r],[0,1.02,.14],35,-1,false,-.195,-.043);break}
 }
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
}

