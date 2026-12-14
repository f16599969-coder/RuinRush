import {Race,clamp} from '../src/race.js';
import {makeView} from '../src/view.js';
import {script} from '../tools/drive.mjs';
import {cuts,meter,locate} from './cuts.js';
import {shoot} from './camera.js';
import {prepare} from './finish-look.js';
import {cards} from './graphics.js';

async function setup(){
 const v=await makeView(document.querySelector('#shot'));
 const base=new Race(),moves=script(true),list=[];
 let i=0;base.start();
 while(base.mode==='run'&&base.time<50){
   while(moves[i]?.[0]<=base.d)base.input(moves[i++][1]);
   list.push(Object.assign(new Race(),base));base.tick(1/120);
 }
 if(base.mode!=='win'||base.score!==22600||base.hits)throw Error('Unexpected gameplay');
 list.push(Object.assign(new Race(),base));
 function evaluate(s){
   let l=0,h=list.length-1;
   while(h-l>1){let j=(l+h)>>1;if(list[j].d<=s)l=j;else h=j}
   const a=list[l],z=list[h],p=clamp((s-a.d)/(z.d-a.d));
   const g=Object.assign(new Race(),a);
   for(const k in a)if(typeof a[k]==='number'&&Math.abs(z[k]-a[k])<2)g[k]+=p*(z[k]-a[k]);
   g.d=s;g.odometer=s;return g
 }
 const idle=new Race();idle.d=64;
 v.prewarm(new Race());
 const finish=prepare(v),paint=cards(document.querySelector('#titles'));
 function render(f){
   const cut=locate(f),p=clamp((f-cut.in)/(cut.out-cut.in)),id=cut.id;
   const g=cut.start===0?idle:evaluate(meter(cut,p));
   const t=g===idle?1.3+f/60:g.time+3.2;
   const count=f===cut.in||f===cut.out-1?1:['rim','wheel','decal','jet','puddle','spin','blaze','kick','back'].includes(id)?4:
    ['head','lamp','title','black','glide','flight'].includes(id)?1:2;
   for(let j=0;j<count;j++){
     const offset=(count===4?.62:.27)*(j/(count-1||1)-.5);
     const pp=clamp(p+(count===1?0:offset)/(cut.out-cut.in)),sub=count===1?g:evaluate(meter(cut,pp));
     window.lens=info=>shoot(info,cut,pp);
     v.frame(sub,count===1?t:sub.time+3.2);
     finish.sample(j)
   }
   finish(cut,p,f,g,count);
   paint(cut,p,f,g);
   return [id,Number(g.d.toFixed(2)),g.mode]
 }
 window.film={render,cuts,finishTime:base.time,res:[v.renderer.domElement.width,v.renderer.domElement.height]};
}
setup().catch(e=>{console.error(e.stack);window.fail=e.message})

