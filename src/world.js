import * as T from 'three';
import {random,PI,point,cos,sin,mix,slope,yaw,ground,split,surface,turns,clamp,smooth,obstacles,rockX,LANE} from './race.js';
import {mesh,box,panel,group,bake,flat,leaf,gray,bright,tex,sticker,labelTexture,Shape,color,V,shade,glow,haloMap} from './art.js';
import {place} from './road.js';
import {ruinsKit,obstacleKit} from './ruins.js';
import {naturalKit} from './jungle.js';
import {weather} from './weather.js';
import {makeFalls} from './water.js';
export {loadForest} from './weather.js';
import {FINISH} from './race.js';
import {canyon} from './valley.js';

// Place scenery in route space. A gap in the canopy at 64 m frames the falls, guardian
// and reflected light seen from the menu's low rear three-quarter camera.
function scenery(scene,small){
  const kit={...naturalKit(small),...ruinsKit()};
  const range={crown:252,pier:230,shrine:446,gate:203,statue:176,cliff:253,post:78,tree:110,palm:98,palm2:98,bush:54,plant:59,fern:48,grass:39,vine:69,rubble:45,column:116,wall:105,turf:82};
  let entries={},rng=random(31881),matrix=new T.Matrix4(),q=new T.Quaternion();
  for(let k of Object.keys(kit))entries[k]=[];
  const R=(a,b)=>mix(a,b,rng());
  function add(name,s,x,y=0,scale=1,rot=0,tilt=0,branch='road'){
    const top=branch==='high',fixed=branch==='ridge'&&s>930&&s<1100;
    // Keep flowers outside the racing line, including the largest guardian's feet.
    if(name==='plant'||name==='bush'||name==='fern'){
      x=Math.sign(x||1)*Math.max(Math.abs(x),5.17+scale*(name==='fern'?1.86:2.24))
    }
    let position=point(s,x,y,top);
    if(fixed){
      position.x-=split(s,false);
      position.y=ground(s)+y
    }
    let size=typeof scale==='number'?V(scale,scale,scale):V(...scale);
    q.setFromEuler(new T.Euler(tilt,(fixed?0:-yaw(s,top))+rot,0,'YXZ'));
    entries[name].push({s,m:matrix.compose(position,q,size).clone()})
  }
  function gate(s){
    add('gate',s,0,-.21);
    for(let k of [-1,1]){
      add('vine',s-1.82,7.33*k,10.385,1.04);
      add('fern',s-1.41,k*8.573,11.29,1.162);
      add('plant',s-1.53,7.385*k,.042,1.451);
      add('bush',s+.843,7.676*k,-.13,1.014)
    }
  }
  function guardian(s,k,x,sc,y=-1.43,a=.575){
    add('statue',s,k*x,y,sc,-k*a);
    add('vine',s-1.88*sc,k*(x+2.18*sc),y+sc*11.63,sc*.91,-k*a);
    add('fern',s-2*sc,k*(x-2.68*sc),y+sc*4.34,sc*1.09,-k*a);
    add('plant',s,k*(x-3.644*sc),y+1.76,sc*1.34)
  }
  add('statue',-29,0,-8,1.82,PI);
  for(let s of [-11,5,22,44,195])gate(s);
  for(let k of [-1,1]){
    add('cliff',-25,k*27,12,[14,57,14]);
    add('palm',-21,k*9,-2,1.61,k*1.145);
    add('column',-23,k*10,-4,2.212,PI);
    for(let s=-15;s<41;s+=10.18){
      for(let i=0;i<3;i++)add('wall',s,k*9.57,i*3.113,[1,1.21,1.49],-k*PI/2)
    }
    guardian(90,k,13.47,1.67,k===-1?-7.17:-2.21);
    guardian(231,k,17.13,2.1,-3.74);
    add('cliff',94,k*32,5,[11,62,9],.2);
    for(let s=104;s<330;s+=R(12,23)){
      if(Math.abs(s-195)<6||Math.abs(s-250)<5)continue;
      const x=k*R(9.24,11.27);
      if(rng()>.37)add('column',s,x,-1.12,R(.81,1.74),-k*.781,R(-.131,.11));
      else add('wall',s,x,-.78,1.42,-k*PI/2);
      add('vine',s-1.18,x-.25*k,5.16,R(.55,.95),R(-.7,.7))
    }
    for(let s=-20;s<342;s+=R(13,23)){
      if(s>49&&s<100&&k<0)continue;
      let w=R(8,16),y=R(-2,8),x=w*1.37+R(13,22);
      add('cliff',s,k*x,y,[w,R(38,58),R(8,13)],R(-.7,.7));
      add('tree',s,k*(x-2),y-.73,R(.93,1.42),R(0,PI))
    }
    for(let s=-13;s<331;s+=R(6.53,8.59)){
      let waterGap=k<0&&s>56&&s<90;
      add('turf',s,k*11.98,-.64,[1.045,1.19,1.15]);
      if(!waterGap){
        if(rng()>.18)add(rng()<.45?'palm':'palm2',s,k*R(9.7,12.21),-.42,R(.81,1.413),R(-3,3));
        if(rng()<.82)add('tree',s,k*R(13.5,17.7),-1.28,R(.84,1.32),R(0,6.2));
        if(rng()>.46)add('vine',s,k*R(9.29,11.72),R(9,12.74),R(.87,1.31),R(0,PI))
      }
      add('rubble',s,6.483*k,-.025,.94,k===-1?PI:0);
      for(let j=0;j<4;j++){
        let u=s+j*1.94;
        if(!waterGap||rng()>.71)add(rng()<.34?'bush':'plant',u,k*R(7.38,9.2),-.24,R(.64,1.41),R(0,6.2));
        if(j%2===0)add('fern',u,k*R(6.87,7.38),-.13,waterGap?.66:R(.83,1.29),R(0,6.2));
        add('grass',u,k*6.38,.139,R(.42,.76),R(0,6.2))
      }
    }
    for(let s=-17;s<315;s+=7.35)add('post',s,k*6.03,0,[.775,R(.77,1.08),1.182]);
  }
  // Tall trunks cant in over the road, alternating sunlit and shaded sections.
  for(let s of [6,29,115,142,165,181,211,275]){
    add('tree',s,-12.46,-1.71,1.21,.52,-.11);
    add('palm',s+4.22,11.71,-.52,1.21,.11,.16);
    add('vine',s-2.35,-5.15,10.74,1.03,-.76)
  }
  add('palm',54,-10.29,-1.74,1.31,.57,-.076);
  add('palm2',96,-18.45,-2.15,1.42,-.52);
  add('fern',57,-7.42,-.13,1.03,.67);
  add('cliff',95,-35,1.41,[13,65,10],-.06);
  add('tree',99,-27.8,1.6,1.28,.28);
  add('palm',93,-21.9,1.32,1.42,-1.71);
  add('tree',86,-36.4,3.7,1.7,.18);
  // Break up the waterfall silhouette. Leave the opening in the middle of
  // the crest clear so sunlight still reaches the starting straight.
  add('cliff',69,-27,9,[6.22,32,5.1],-.52);
  add('cliff',70,-22,3.6,[4.82,29,4.46],.201);
  add('palm2',69.5,-16.71,-1.03,.96,.12,.21);
  add('palm',65.8,-13.51,-1.48,1.136,.72,.036);
  add('tree',64.5,-20.11,-1.48,1.29,1.6,.04);
  add('tree',67.4,-28.2,4.3,1.15,1.12);
  for(let j=0;j<7;j++){
    add('plant',65+j*.96,-13.1-j*.73,.55+j*.48,1+j*.13,j*2.42);
    add('fern',65+j*1.21,-10.13-j*.87,.34+j*.24,1.34+j*.044,j*1.17);
  }
  add('vine',69.3,-14.93,8.12,1.34,1.13);
  add('vine',67.2,-12.38,7.19,1,-.831);
  add('vine',71.7,-18,8.52,1.71,.75);
  add('palm',84.14,-16.74,-.67,.93,-.88,.14);
  add('palm2',87.33,-19.45,.71,1.29,1.71,-.21);
  add('vine',85.76,-16.12,8.66,1.05,-1.4);
  add('vine',85.85,-9.62,3.96,.803,-.6);
  // Ferns cling to ledges on the eastern bank of the falls.
  add('vine',82.63,-15.99,9.271,1.33,-.62);
  add('vine',82.75,-15.44,5.917,1.12,.91);
  add('fern',82.63,-15.91,3.37,1.344,-1.4);
  add('fern',82.51,-16.13,6.13,1.508,.22);
  add('plant',82.82,-15.71,1.71,1.413,-.421);
  // Layered mid-story behind the walls, keeping the ground-level driving
  // silhouettes clean. Some dry stone shows through in the distance.
  for(let k of [-1,1])for(let n=0;n<11;n++){
    const d=96+n*15.41+k*5.13;
    add('plant',d,k*(13.7+Math.cos(d)*1.6),.94,1.81+Math.sin(d*.5)*.37,d*.922);
    add('fern',d-1.112,k*11.98,.55,1.77,d*1.17);
  }
  for(let n of [89,96,225,236]){
    for(let k of [-1,1]){
      add('fern',n,k*9.52,.27,1.6,.14*n);
      add('bush',n+1.78,k*10.86,-.1,1.31,.21*n);
      add('plant',n+3.81,k*9.29,.04,1.84,.91*n);
    }
  }
  canyon({add,guardian,gate});
  const batches=[],materials=weather();
  const trees=new Set(['crown','bush','plant','fern','palm','palm2','grass','vine','tree']);
  for(let [name,objects] of Object.entries(entries)){
    if(!objects.length)continue;
    const high=range[name]>130,reach=range[name]*(small&&!high?.708:1);
    const parts=kit[name].children.map(org=>{
      let surface=org.material===flat?flat:!trees.has(name)?materials.rock:org.material===leaf?materials.leaf:materials.bark;
      let model=new T.InstancedMesh(org.geometry,surface,objects.length);
      model.name='scenery '+name;
      if(['gate','statue','tree','cliff','palm','palm2','shrine'].includes(name))model.layers.enable(2);
      if(surface===materials.leaf)model.customDepthMaterial=materials.depth;
      model.instanceMatrix.setUsage(T.DynamicDrawUsage);
      model.receiveShadow=true;
      model.castShadow=org.castShadow&&name!=='pier'&&name!=='crown'&&(!small||!['grass','plant','bush','fern','vine','post','rubble'].includes(name));
      model.frustumCulled=false;
      if(small) {
        // The wet road fades to its material beyond 26 m. Only draw the local
        // instance range in its reflection pass, preserving the full camera view.
        model.onBeforeRender=(renderer,scene,camera)=>{
          if(camera.userData.reflection){model.userData.mirrorCount=model.count;model.count=model.userData.localCount}
        };
        model.onAfterRender=(renderer,scene,camera)=>{
          if(camera.userData.reflection)model.count=model.userData.mirrorCount
        }
      }
      model.onBeforeShadow=()=>{model.userData.drawCount=model.count;model.count=model.userData.localCount??0};
      model.onAfterShadow=()=>{model.count=model.userData.drawCount};
      scene.add(model);return model
    });
    batches.push({objects,parts,reach,name})
  }
  let last=-100,wasWide=false;
  return (s,t,wide)=>{
    materials.clock.value=t;
    if(Math.abs(s-last)<3&&wide===wasWide)return;last=s;wasWide=wide;
    for(let {objects,parts,reach,name} of batches){
      let n=0,nLocal=0;
      const near=reach>130?52:43;
      const far=s<360&&name!=='shrine'?Math.min(reach,161):reach;
      for(let j=0;j<2;j++){
        for(let item of objects){
          if((item.s<s-(wide?102:reach>130?26:17)&&!(s<49&&item.s<12))||item.s>far+s)continue;
          if((item.s<s+near)!==(j===0))continue;
          for(let obj of parts)obj.setMatrixAt(n,item.m);
          n++
        }
        if(j===0)nLocal=n
      }
      for(let obj of parts){obj.visible=n>0;obj.count=n;obj.userData.localCount=nLocal;obj.instanceMatrix.needsUpdate=true}
    }
  }
}
function hazard(scene){
  const models=obstacleKit(),obs=[],stone=weather().rock;
  for(const model of Object.values(models))for(const part of model.children){
    if(part.material===gray)part.material=stone;
    part.layers.enable(2)
  }
  let ringMap=tex(192,192,(g,w,h)=>{
    g.fillStyle='#ff5633';g.beginPath();g.moveTo(96,6);g.lineTo(187,96);g.lineTo(96,186);g.lineTo(5,96);g.fill();
    g.strokeStyle='#fff5cb';g.lineWidth=8;g.stroke();
    g.fillStyle='#fffbe0';g.font='900 125px Arial';g.textAlign='center';g.fillText('!',96,139)
  });
  const alarm=sticker(ringMap,true);
  obstacles.forEach(o=>{
    o.lanes.forEach((lane,i)=>{
      if(o.type==='pillar'&&i)return;
      let a=models[o.type].clone();scene.add(a);
      let x=lane*LANE;
      place(a,o.d,x);
      let mark=place(panel(scene,alarm,0,0,0,1.32,1.32),o.d-.08,o.type==='pillar'?2.48:x,2.61);
      let contact=place(panel(scene,shade,0,0,0,o.type==='pillar'?8:4.69,3.43),o.d,x,.063);
      contact.rotation.order='YXZ';contact.rotation.x=-PI/2+slope(o.d);
      obs.push({a,o,x,mark,contact})
    })
  });
  return(g,t,s)=>{
    for(let {a,o,x,mark,contact} of obs){
      let d=o.d-s;
      a.visible=contact.visible=d<108&&d>-9.86&&(d>2.42||g.impact<.001);
      mark.visible=d<60&&d>3&&g.mode!=='ready';
      if(g.mode==='ready'){a.visible=contact.visible=false;continue}
      if(!a.visible)continue;
      if(o.type==='rock'){
        let px=rockX(o,s);
        a.position.x=contact.position.x=point(o.d,px).x;
        a.position.y=surface(o.d)+1.51+Math.abs(.49*sin(d*.28));a.rotation.z=d*.13;
      }else if(o.type==='pillar'){
        const f=smooth(50,12,d);
        a.position.copy(point(o.d,5.455,.52));
        a.rotation.z=f*1.493;
        contact.position.x=point(o.d,2.671).x
      }
      mark.position.y=surface(o.d)+(o.type==='rock'?4.59:o.type==='block'?4.02:3.07)+sin(6*t)*.157
    }
  }
}
function markers(scene){
  const arrow=tex(256,192,(g,w,h)=>{
    g.fillStyle='#1b282b';g.fillRect(0,0,w,h);g.strokeStyle='#f4b434';g.lineWidth=12;g.strokeRect(0,0,w,h);
    g.lineWidth=34;g.strokeStyle='#ffcc26';for(let x of [42,132]){g.beginPath();g.moveTo(x,31);g.lineTo(x+66,96);g.lineTo(x,161);g.stroke()}
  });
  const m=bright(0xffffff,{map:arrow,side:T.DoubleSide}),directions=group(scene);
  for(let {dir,d} of turns)for(let i=0;i<6;i++){
    let s=d+9+i*8.4,k=-dir;
    let sign=place(panel(directions,m,0,0,0,2.66*dir,1.94),s,k*6.911,1.993,-.51*k);
    sign.material.side=T.DoubleSide;
    place(box(directions,grayForSign(),0,0,0,.18,1.93,.176),s,k*6.916,.774)
  }
  bake(directions,true);
  function grayForSign(){return 0x534931}
  let finish=tex(1024,180,(g,w,h)=>{
    g.fillStyle='#eb4a1c';g.fillRect(0,0,w,h);g.fillStyle='#ffde57';g.fillRect(0,0,w,9);g.fillRect(0,h-9,w,9);
    g.font='italic 900 163px Arial Black, Arial';g.textAlign='center';g.fillStyle='#fff4dc';g.fillText('FINISH',512,149,726);
    for(let k of [0,1])for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      g.fillStyle=(i+j)%2?'#152b31':'#faf1d6';g.fillRect(864*k+40*j,10+40*i,40,40)
    }
  });
  place(panel(scene,bright(0xffffff,{map:finish}),0,0,0,12.52,2.19),FINISH-.007,0,7.876);
}
import {makeHurdles} from './hurdles.js';
export function makeWorld(scene,small){
  const scatter=scenery(scene,small),obs=hazard(scene),hurdles=makeHurdles(scene),falls=makeFalls(scene,small);
  markers(scene);
  return (g,t,s,camera)=>{scatter(s,t,g.mode==='ready'&&(!camera||document.body.classList.contains('inspecting')));obs(g,t,s);hurdles(g,t,s);falls(s,t)}
}
