import * as T from 'three';
import {smooth} from '../src/race.js';
// In-engine finishing pass. Textures hold adjacent shutter samples of the simulation,
// so spinning wheels, rain and the moving camera blur at their own speeds.
export function prepare(view){
 const r=view.renderer,w=r.domElement.width,h=r.domElement.height;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const buffers=Array.from({length:4},()=>{const b=new T.FramebufferTexture(w,h);b.minFilter=b.magFilter=T.LinearFilter;return b});
 const u={};
 for(const n of ['now','samples','shutter','exposure','flare','vignette','black','head','matte','pull','halation','shock'])u[n]={value:0};
 for(let j=0;j<4;j++)u['neg'+j]={value:buffers[j]};
 const effect=new T.ShaderMaterial({
  uniforms:u,depthTest:false,depthWrite:false,vertexShader:`
  varying vec2 coord;
  void main(){gl_Position=vec4(position.xy,0.,1.);coord=uv;}`,
  fragmentShader:`uniform sampler2D neg0,neg1,neg2,neg3;
   uniform float now,samples,shutter,exposure,flare,vignette,black,head,matte,pull,halation,shock;
   varying vec2 coord;
   float luma(vec3 c){return dot(c,vec3(.229,.676,.095));}
   float grain(vec2 pt){vec3 p=fract(vec3(pt.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
   vec3 film(vec2 q){vec3 a=texture2D(neg0,q).rgb;
     if(samples>1.)a+=texture2D(neg1,q).rgb;
     if(samples>2.)a+=texture2D(neg2,q).rgb+texture2D(neg3,q).rgb;
     return a/samples;}
   vec3 glare(vec2 q){
     vec3 c=texture2D(neg0,q).rgb;float l=luma(c);
     return c*(smoothstep(.76,.998,l)+.45*smoothstep(.81,.97,c.b)*max(0.,c.b-c.r)+head*.35*smoothstep(.83,1.,c.r)*max(0.,c.r-c.g));
   }
   void main(){
     vec2 uv=coord,d=uv-vec2(.5,.526);
     float r2=dot(d,d),rr=smoothstep(.036,.344,r2);
     vec3 c=film(uv);
     // On fast moving shots the edge of the lens carries the motion of the track.
     float travel=shutter*rr+pull;
     vec3 b=vec3(.0);vec2 trail=d*travel;
     if(travel>.001){
       for(int n=0;n<9;n++){float bias=(float(n)/8.-.5);b+=texture2D(neg0,uv+bias*trail).rgb;}
       c=mix(c,b/9.,min(.92,.67*rr+pull*3.4));
     }
     vec2 ab=d*(.0026*rr+.008*pull+.001*shock);
     c.r=mix(c.r,texture2D(neg0,uv+ab).r,.31*rr);
     c.b=mix(c.b,texture2D(neg0,uv-ab).b,.31*rr);
     vec3 gl=vec3(0.),beam=gl;
     for(int i=0;i<12;i++){
        float a=float(i)+.5,phase=a*2.4;
        vec2 disk=vec2(.5625*cos(phase),sin(phase))*(.0018*a);
        gl+=glare(uv+disk)*(.116-.0054*a);
        float dist=.00083*a*a;
        beam+=(glare(uv-vec2(dist,.0))+glare(uv+vec2(dist,.0)))*(.073-.005*a);
     }
     float l=luma(c);float lum=smoothstep(.08,.85,l);
     c=mix(vec3(l),c,1.108);
     c=(c-.42)*1.095+.423;
     c+=vec3(-.014,.019,.036)*(1.-lum)+vec3(.042,.007,-.051)*lum;
     c+=vec3(-.012,.017,.014)*smoothstep(.08,.26,c.g-c.r);
     c*=exposure;
     c+=gl*vec3(1.,.883,.76)*halation;
     c+=beam*vec3(.78,.91,1.)*flare;
     if(head>.5&&head<1.5){
      float y=uv.y-.474-.028*(uv.x-.5);
      c+=vec3(.49,.72,.97)*(.053*exp(-abs(y)*21.)+.135*exp(-abs(y)*297.))*flare;
     }
     c=mix(c,vec3(1.,.885,.68),shock*.26);
     c*=1.-smoothstep(.03,.57,r2)*vignette;
     c*=1.-matte*(1.-smoothstep(.09,.659,uv.x));
     c+=vec3(.004,.033,.046)+vec3(.004,.041,.056)*matte*(1.-uv.x);
     c=clamp(c,.0,1.);
     c+=.017*(grain(gl_FragCoord.xy+mod(now*37.,121.))-.5);
     gl_FragColor=vec4(mix(c,vec3(.006,.015,.021),black),1.);
   }`});
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),effect);
 plane.frustumCulled=false;scene.add(plane);
 const hit=(f,n,fade=9)=>f<n?0:Math.exp(-(f-n)/fade);
 const pass=(cut,p,f,g,ns)=>{
    const id=cut.id;
    const near=['head','lamp','rim','wheel','spin','decal','puddle','jet'].includes(id);
    const cool=['glide','flight','dock','break','title','black'].includes(id);
    const head=id==='head',back=id==='lamp',hero=id==='title';
    const impact=hit(f,350,4)*.53+hit(f,600,4)*.26+hit(f,1200,4)*.24+hit(f,1250,4)*.33+hit(f,1350,5)*.7+hit(f,1500,4)+hit(f,1600,5)*.45;
    const drag=[99,199,299,349,499,574,799,857,999,1149,1249,1349,1499,1599].reduce((q,n)=>q+(f>n-6&&f<=n?.104*smooth(n-6,n,f):0),0);
    const grade={
      now:f,samples:ns,shutter:near||cool?0:id==='blast'?.097:.045,
      exposure:head?.93:back?.82:hero?1.01:.991,flare:head?.91:back?.48:near?.27:.083,
      vignette:head||back?.89:near?.62:hero?.52:.42,
      black:id==='black'?1:Math.max(1-smooth(0,10,f),smooth(168,175,f),0)*(f<176?1:0),
      matte:hero?.89:0,pull:drag,head:head?1:back?2:0,halation:near?.286:.115,shock:impact};
    for(const [k,value] of Object.entries(grade))u[k].value=value;
    r.render(scene,camera)
 };
 pass.sample=j=>r.copyFramebufferToTexture(buffers[j]);
 return pass
}
