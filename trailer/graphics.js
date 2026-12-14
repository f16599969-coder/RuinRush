import {challenge} from './challenge.js';
// 1920 x 1080 graphics grid. No external fonts, images or services.
import {smooth} from '../src/race.js';
const white='#fffbed',yellow='#ffcb20',ink='#03161b';
const cn='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
const condensed='Impact,"Arial Narrow","Liberation Sans Narrow",sans-serif';
export function cards(canvas){
 const ctx=canvas.getContext('2d',{alpha:true}),W=innerWidth,H=innerHeight;
 canvas.width=W;canvas.height=H;
 ctx.setTransform(W/1920,0,0,H/1080,0,0);
 const c=ctx,save=()=>c.save(),restore=()=>c.restore();
 const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 function polygon(color,...coords){
  c.beginPath();c.moveTo(coords[0],coords[1]);for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fillStyle=color;c.fill()
 }
 function text(str,x,y,size,color,font=cn,weight=900,stroke=0,space=0){
  c.font=weight+' '+size+'px '+font;c.letterSpacing=space+'px';
  if(stroke){c.lineJoin='round';c.strokeStyle=color;c.lineWidth=stroke;c.strokeText(str,x,y)}
  c.fillStyle=color;c.fillText(str,x,y)
 }
 function stripes(x,y,h,col=yellow){
  save();c.translate(x,y);c.transform(1,0,-.38,1,0,0);
  for(const [a,b] of [[0,.83],[1,.41],[1.58,.28]])fill(col,h*a,0,h*b,h);
  restore()
 }
 const gradient=(x,y,x2,y2,...colors)=>{
  const v=c.createLinearGradient(x,y,x2,y2);colors.forEach((color,i)=>v.addColorStop(i/(colors.length-1),color));return v
 };
 const glow=(amt=1)=>{c.shadowColor='rgba(0,8,13,.84)';c.shadowBlur=amt*15*W/1920;c.shadowOffsetY=amt*5*W/1920};
 function wipe(f,center,flip=false){
  const t=(f-center)/7;
  if(Math.abs(t)>1)return;
  save();if(flip){c.translate(1920,0);c.scale(-1,1)}
  c.transform(1,0,-.42,1,1170+t*1670,0);
  fill('#ffbb0038',-312,0,340,1080);
  fill(yellow,-90,0,116,1080);fill('#fff8ce',58,0,13,1080);
  fill('#051417',-347,0,245,1080);fill(white,-377,0,9,1080);
  restore()
 }
 function raceCaption(f,t0,t1,a,b,x,y,size,mirror=false){
   if(f<t0||f>=t1)return;
   const q=smooth(t0,t0+10,f),ex=smooth(t1-8,t1,f),dir=mirror?-1:1;
   save();c.globalAlpha=(1-ex)*smooth(t0,t0+5,f);
   const shadow=gradient(0,0,910,0,'#021319db','#01171c80','#01171c00');
   save();if(mirror){c.translate(1920,0);c.scale(-1,1)}fill(shadow,0,0,926,1080);restore();
   c.translate(x-270*(1-q)*dir+152*ex*dir,y);c.rotate(-.052);c.transform(1,0,-.19,1,0,0);
   save();glow(.82);text(a,0,0,size,white,cn,900,size*.03);
   text(b,a.length*size+6+(1-q)*94,0,size,yellow,cn,900,size*.03);restore();
   const len=(a.length+b.length)*size;
   polygon(yellow,8,14,len*q+6,14,len*q-13,21);
   restore()
 }
 function readout(g,f,start,end){
   const d=Math.floor(g.d),v=Math.round(g.v*3.6);
   save();c.globalAlpha=smooth(start,start+6,f)*(1-smooth(end-6,end,f));
   const shade=gradient(0,820,0,1090,'#00101500','#001015aa');
   fill(shade,0,800,1920,280);
   save();glow(.8);c.translate(122,943);c.transform(1,0,-.22,1,0,0);
   text(String(d),0,0,60,white,condensed,400);text('/ 1200 M',d<1000?114:143,0,28,'#ffeecc',condensed,400,0,1);
   fill('#ffffeb66',0,14,254,6);fill(yellow,0,14,254*g.d/1200,6);restore();
   save();c.translate(1562,947);glow(.75);c.transform(1,0,-.22,1,0,0);
   c.textAlign='right';text(''+v,159,0,99,white,condensed,400,0,-1);c.textAlign='left';
   text('KM/H',172,-5,32,yellow,condensed,400,0,.7);
   for(let i=0;i<16;i++)fill(v/146*16>=i?i>12?'#ff7f23':yellow:'#ffffff88',i*15+6,14,12,8);
   restore();restore()
 }
 function logo(frame){
  const t=frame-1600,p=smooth(0,11,t),motion=1+Math.exp(-.28*t)*.31;
  save();c.globalAlpha=p; c.translate(100-404*(1-p),484);
  c.rotate(-.053);c.scale(motion,motion);c.transform(1,0,-.174,1,0,0);
  save();glow(.75);stripes(13,-258,33);
  text('RUIN RUSH',94,-225,43,white,condensed,400,0,7);
  fill(gradient(349,0,727,0,yellow,'#ffb90000'),347,-247,441,3);restore();
  const silver=gradient(0,-173,0,2,'#fffbec','#ffffff','#c1d9da');
  const gold=gradient(0,-173,0,0,'#fff381','#ffca12','#ff8900');
  for(let j=0;j<4;j++){
    const a=smooth(1+2*j,10+2*j,t);
    save();c.globalAlpha*=a;c.translate(j*194-93*(1-a),0);
    const ch='遗迹狂飙'[j];
    text(ch,-8,12,190,ink,cn,1000,13);text(ch,-2,3,190,j<2?'#718287':'#8c4008',cn,1000,8);
    text(ch,0,0,190,j<2?silver:gold,cn,1000,5);restore()
  }
  polygon(yellow,35,28,788,19,770,35,303,36);
  polygon(white,95,34,484,31,453,40,13,44);
  restore();
  challenge(c,t,{smooth,white,yellow,condensed,cn,text,fill,gradient,glow,stripes});
 }
 function count(f){
   const a=smooth(208,218,f)*(1-smooth(279,292,f));save();c.globalAlpha=a;
   fill(gradient(0,0,783,0,'#00182292','#01171c00'),0,0,794,1080);
   c.translate(131-113*(1-a),360);c.rotate(-.053);c.transform(1,0,-.165,1,0,0);
   glow(.77);text('1200',0,0,174,yellow,condensed,400,0,-1);
   text('米',354,-5,66,white,cn,1000,2);
   fill(white,6,17,411*a,6);
   text('逃 出 神 殿',5,97,59,white,cn,900,1.1,4);restore()
 }
 return (cut,p,f,g)=>{
   c.clearRect(0,0,1920,1080);
   if(cut.id==='black'){
    fill('#031419',0,0,1920,1080);
    save(); c.translate(941,549);c.rotate(-.05);c.transform(1,0,-.17,1,0,0);
    const z=1.14-.22*p+.18*Math.pow(p,6);c.scale(z,z);
    c.textAlign='center';
    text('63',0,164,428,yellow,condensed,400,0,-6);c.textAlign='left';
    stripes(-364,81,72,white);stripes(253,-175,72,white);
    restore()
   }
   if(f>=208&&f<292)count(f);
   for(const [a,b] of [[500,575],[750,800],[925,1000],[1150,1200],[1300,1350]])if(f>=a&&f<b)readout(g,f,a,b);
   if(f>=600&&f<746){
     const q=f<700?600:700;const end=f<700?699:746;
     const a=smooth(q,q+7,f)*(1-smooth(end-8,end,f));
     save();c.globalAlpha=a;c.translate(146-83*(1-a),241);c.rotate(-.057);c.transform(1,0,-.17,1,0,0);glow(.72);
     text('完美漂移',0,0,75,white,cn,900,2.6);
     fill(yellow,0,17,(f<700?157:315)*a,7);fill('#fffbd999',0,17,315,2);
     text('蓄力',3,81,37,white,cn,800,.4);text('+50%',108,84,55,yellow,condensed,400);restore()
   }
   raceCaption(f,1198,1251,'前方','断桥',121,794,114);
   raceCaption(f,1260,1345,'飞','过去',1330,369,129,true);
   if(f>=1600)logo(f);
   wipe(f,175);wipe(f,200,true);wipe(f,575);wipe(f,1000,true);wipe(f,1600);
 }
}
