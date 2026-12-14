import * as T from 'three';
import {random} from './race.js';
import {tex} from './art.js';
import stoneColor from '../assets/forest/mossy_rock_diff_1k.webp';
import stoneNormal from '../assets/forest/mossy_rock_nor_gl_1k.webp';
import trunkMap from '../assets/forest/bark_brown_01_diff_1k.webp';
import treeMap from '../assets/forest/island_tree_01.webp';
import fernMap from '../assets/forest/fern_02.webp';

// Cut-outs share an atlas so palm tips, fern sprays, canopy and vines need a single shader.
// Each tile is a complete stem pointing north, with a small gutter for mip filtering.
function foliageAtlas(tree,fern){
  const r=random(506),tone=(v,b)=>'rgb('+Math.round(v*.676)+','+v+','+b+')';
  return tex(1024,1024,(g,w,h)=>{
    function tile(n,paint){
      g.save();g.translate((n%2)*512,Math.floor(n/2)*512);
      g.beginPath();g.rect(2,2,508,508);g.clip();paint();g.restore()
    }
    function stroke(a,b,c,d,width,col){
      g.lineWidth=width;g.strokeStyle=col;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()
    }
    tile(0,()=>{
      // Overlapping, tapering palm leaflets. The midrib carries a light, waxy edge.
      for(let k of [-1,1]){
        for(let i=0;i<27;i++){
          let t=(i+r()*.7)/27, y=458-t*388, x=256+Math.sin(t*6)*2;
          let a=.14+.94*Math.sin((.18+t*.82)*Math.PI)**.47;
          let len=235*a*(.73+r()*.25),end=x+k*len,tip=Math.max(6,y-34-len*(.32+r()*.29));
          let value=88+Math.floor(r()*64),albedo=g.createLinearGradient(x,y,end,tip);
          albedo.addColorStop(0,'#344c25');albedo.addColorStop(.24,tone(value,54));albedo.addColorStop(1,tone(Math.floor(value*1.18),42));
          g.fillStyle=albedo;let mid=x+k*len*.62,yy=(y+tip)*.5;
          g.beginPath();g.moveTo(x,y+6);g.quadraticCurveTo(mid,yy+10,end,tip);
          g.quadraticCurveTo(mid,yy-19,x,y-6);g.closePath();g.fill();
          g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(mid,yy-4,end,tip);
          g.strokeStyle='#c5d97977';g.lineWidth=1.5;g.stroke()
        }
      }
      stroke(256,508,256,31,6,'#6e9644');stroke(254,508,254,28,2,'#c4ca7a')
    });
    const samples=[[5,6,52,150],[62,5,71,150],[136,9,54,132],[197,16,53,127],[264,5,51,158],[6,235,66,142],[81,219,58,164],[158,229,62,149]];
    function blade(x,y,angle,width,len,choice){
      const src=samples[choice].map(e=>e*1024/384);
      g.save();g.translate(x,y);g.rotate(angle);g.drawImage(tree,...src,-width*.5,-len,width,len);g.restore()
    }
    tile(1,()=>{
      // A dense irregular crown, assembled once from scanned leaves. Draw darker branches first.
      function branch(x,y,a,L,n){
        let ex=x+Math.sin(a)*L,ey=y-Math.cos(a)*L;
        stroke(x,y,ex,ey,n*1.86+.9,'#605537');
        if(n>0){
          for(let side of [-1,1])branch(ex,ey,a+side*(.43+r()*.56),L*(.51+r()*.21),n-1);
          branch(ex,ey,a+(r()-.5)*.82,L*.68,n-1)
        }else{
          for(let i=0;i<10;i++){
            let u=r(),len=24+r()*33;
            blade(x+(ex-x)*u,y+(ey-y)*u,a+(r()-.5)*3.85,len*(.41+r()*.33),len,Math.floor(r()*8))
          }
        }
      }
      for(let k of [-1,0,1])branch(256,512,k*.54,128+r()*16,3)
    });
    tile(2,()=>{
      g.drawImage(tree,62*1024/384,6*1024/384,72*1024/384,152*1024/384,0,0,512,512);
      g.globalCompositeOperation='source-atop';
      for(let k of [-1,1]){
        for(let j=0;j<42;j++){
          let y=474-j*10.35,root=280-y*.015;
          g.beginPath();g.moveTo(root,y);g.quadraticCurveTo(root+k*152,y-62,root+k*246,y-147);
          g.strokeStyle=r()>.4?'#bdce7926':'#16231836';g.lineWidth=j%3?1.4:3;g.stroke()
        }
      }
      g.globalCompositeOperation='destination-out';
      for(let k of [-1,1])for(let i=0;i<10;i++){
        let y=100+r()*410,x=k<0?-8:520;
        g.beginPath();g.moveTo(x,y-35);g.lineTo(258+k*(40+r()*152),y+50);
        g.lineTo(x,y-28+r()*19);g.closePath();g.fill()
      }
    });
    tile(3,()=>g.drawImage(fern,304,8,174,790,4,4,504,504))
  })
}

let maps={},ready;
export function loadForest(){
  if(ready)return ready;
  const loader=new T.TextureLoader();
  ready=Promise.all([stoneColor,stoneNormal,trunkMap,treeMap,fernMap].map(u=>loader.loadAsync(u))).then(([rock,normal,bark,tree,fern])=>{
    const foliage=foliageAtlas(tree.image,fern.image);
    for(const t of [rock,normal,bark]){
      t.wrapS=t.wrapT=T.RepeatWrapping;
      t.colorSpace=t===normal?T.NoColorSpace:T.SRGBColorSpace;
      t.anisotropy=2
    }
    foliage.anisotropy=1;
    maps={rock,normal,bark,foliage};tree.dispose();fern.dispose();
    return maps
  });
  return ready
}

// Project in world metres. Column sides use a different projection to a stone's top face,
// so details keep the same density on the road edges, statue, gate and distant cliffs.
export function fallenStone(){
  return new T.MeshStandardMaterial({map:maps.rock,normalMap:maps.normal,normalScale:new T.Vector2(.67,.67),roughness:.66,metalness:.04})
}
export function weather(){
  const clock={value:0};
  const rock=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.67,metalness:.04});
  const bark=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const leaf=new T.MeshLambertMaterial({vertexColors:true,map:maps.foliage,alphaTest:.292,side:T.DoubleSide});
  const depth=new T.MeshDepthMaterial({map:maps.foliage,side:T.DoubleSide,depthPacking:T.RGBADepthPacking,alphaTest:.35});
  function addWind(s){
    s.uniforms.leafTime=clock;
    s.vertexShader='uniform float leafTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
      float wave = sin(leafTime*1.37+p.x*.69+p.z*.46) + .32*sin(leafTime*2.14+p.y*2.27-p.x);
      float tip = clamp(fract(uv.y*2.),0.,1.);
      transformed.xz += vec2(.093,-.053)*wave*tip;
      transformed.y += .027*wave*tip;
    `)
  }
  depth.onBeforeCompile=addWind;
  leaf.onBeforeCompile=s=>{
    addWind(s);
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      // Thin foliage transmits yellow-green light at grazing angles.
      #if NUM_DIR_LIGHTS > 0
        vec3 lightDir=directionalLights[0].direction;
        vec3 eye=normalize(vViewPosition);
        float forward=pow(max(0.,dot(lightDir,-eye)),4.);
        float transmitted=clamp(-dot(normal,lightDir),0.,1.);
        outgoingLight+=diffuseColor.rgb*vec3(1.41,1.14,.65)*(.12+transmitted*(.251+forward*.8));
        float gloss=pow(max(0.,dot(reflect(-lightDir,normal),eye)),28.);
        outgoingLight+=vec3(.34,.38,.26)*gloss*(.07+min(1.,4.*reflectedLight.directDiffuse.g));
        outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.24,.68,.08))),.214);
      #endif
      #include <opaque_fragment>
    `)
  };
  function projected(s){
    s.vertexShader='varying vec3 vMetres;varying vec3 vFace;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      mat4 rockWorld=modelMatrix;
      #ifdef USE_INSTANCING
        rockWorld*=instanceMatrix;
      #endif
      vMetres=(rockWorld*vec4(transformed,1.)).xyz;
      mat3 basis=mat3(rockWorld);
      vFace=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
    `);
    s.fragmentShader='varying vec3 vMetres; varying vec3 vFace;uniform sampler2D surfaceData;\n'+s.fragmentShader
  }
  bark.onBeforeCompile=s=>{
    projected(s);s.uniforms.surfaceData={value:maps.bark};
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvB=vec2(vMetres.x + .137*vMetres.z,vMetres.y+vMetres.z*.08);
      vec2 uvC=vec2(vMetres.z - .137*vMetres.x,vMetres.y-vMetres.x*.08);
      float ratio=smoothstep(.21,.82,abs(vFace.x));
      vec3 grain=mix(texture2D(surfaceData,uvB*vec2(.37,.268)).rgb,texture2D(surfaceData,uvC*vec2(.37,.268)).rgb,ratio);
      diffuseColor.rgb*=vec3(.21,.19,.19)+grain*3.4;
      float moss=smoothstep(.065,.15,texture2D(surfaceData,uvB*.13).g);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,1.16,.77),moss);
      diffuseColor.rgb+=grain*.04;
    `)
  };
  rock.onBeforeCompile=s=>{
    projected(s);s.uniforms.surfaceData={value:maps.rock};s.uniforms.relief={value:maps.normal};
    s.fragmentShader='uniform sampler2D relief;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 face=abs(vFace);
      vec2 uvRock=(face.y>max(face.x,face.z)?vMetres.xz:face.x>face.z?vMetres.zy:vMetres.xy)*.218;
      vec3 raw=texture2D(surfaceData,uvRock).rgb;
      vec3 detail=texture2D(surfaceData,vMetres.xz*.069+vMetres.y*vec2(.083,.123)).rgb;
      float wetness=1.-smoothstep(.09,.35,detail.g);
      float moss=smoothstep(.18,.42,raw.g+detail.g*.38+max(0.,vFace.y)*.052);
      float metal=smoothstep(.06,.35,diffuseColor.r-diffuseColor.g*1.25);
      vec3 stained=diffuseColor.rgb*(.26+raw*2.59+detail*.56);
      vec3 lichen=vec3(.49,.84,.40)*raw.g+vec3(.012,.028,.011);
      float mineral=1.-smoothstep(.016,.14,diffuseColor.g-diffuseColor.r);
      vec3 overgrown=mix(stained,lichen,.57*mineral);
      diffuseColor.rgb=mix(stained,overgrown,moss*(1.-metal));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,1.05,.73)+.012,metal);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.765-wetness*.30-metal*.28,.26,.85);
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor+=metal*.51;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 reliefN=texture2D(relief,uvRock).rg*2.-1.;
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec2 du=dFdx(uvRock),dv=dFdy(uvRock);
      vec3 tx=cross(dy,normal),ty=cross(normal,dx);
      vec3 U=tx*du.x+ty*dv.x,V=tx*du.y+ty*dv.y;
      float inv=inversesqrt(max(1.e-14,max(dot(U,U),dot(V,V))));
      normal=normalize(normal+(U*reliefN.x+V*reliefN.y)*inv*mix(.62,.26,metal));
    `)
  };
  return {rock,leaf,bark,depth,clock}
}
