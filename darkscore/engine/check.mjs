import {launch} from '../../tools/browser.mjs';
import {script} from '../../tools/drive.mjs';
import fs from 'node:fs';
const b=await launch();
try{
const page=await b.newPage();
page.on('console',msg=>{if(msg.type()!=='warning')console.log(msg.text().slice(0,120))});
page.on('pageerror',e=>console.log(e.message));
const music='assets/Afterdark.mp3';
const score='data:audio/mpeg;base64,'+fs.readFileSync(music).toString('base64');
const race=fs.readFileSync('src/race.js','utf8').replaceAll('export ','');
const sound=fs.readFileSync('src/sound.js','utf8').replaceAll(/^import .*/gm,'').replaceAll('export ','');
await page.addScriptTag({content:race+'\nconst song='+JSON.stringify(score)+';\n'+sound});
await page.evaluate(()=>window.referenceMix={...MIX});
for(const mode of ['full','dry','pause','crash','practice','loop']){
 const len=mode==='pause'?6:mode==='loop'?58:mode==='full'||mode==='dry'?46:16;
 const output=await page.evaluate(async ({mode,len,keys})=>{
   const off=new OfflineAudioContext(2,48000*len,48000), audio=makeSound(off);
   await audio.prepare();if(!audio.ready)throw Error('decode');
   const r=new Race((e,k)=>audio.event(e,k)),trace=[];let ix=0;
   Object.assign(MIX,window.referenceMix);
   if(mode==='dry')MIX.music=0;
   if(mode==='loop')MIX.engine=MIX.effects=0;
   r.start(mode==='practice');
   if(mode==='practice')ix=keys.findIndex(([m])=>m>860);
   for(let j=0;j<60*len;j++){
     audio.clock=j/60;
     if(mode==='pause'){
       if(j===60||j===120)r.pause();
       if(j===180)audio.muted=true;
       if(j===223)audio.muted=false;
       if(j===232)r.start(true);
       if(j===270){r.reset();audio.event('home')}
     }
     if(mode!=='crash'&&mode!=='loop')while(ix<keys.length&&r.d>=keys[ix][0])r.input(keys[ix++][1]);
     if(mode!=='loop')r.tick(1/60);
     audio.update(r)
   }
   const result=await off.startRendering();
   const l=result.getChannelData(0),r0=result.getChannelData(1),buf=window.raw=new Int16Array(l.length*2);
   let peak=0,e=0,section=0;
   for(let i=0;i<l.length;i++){
     peak=Math.max(peak,Math.abs(l[i]),Math.abs(r0[i]));e+=l[i]**2;
     buf[i*2]=Math.round(l[i]*32767);buf[i*2+1]=Math.round(r0[i]*32767);
     section+=l[i]**2;
     if(i%48000===47999){trace.push(Math.round(10*Math.log10(section/48000)));section=0}
   }
   return {mode,peak,db:10*Math.log10(e/l.length),trace,result:r.mode}
 },{mode,len,keys:script(true)});
 const expected={full:'win',dry:'win',pause:'ready',crash:'dead',practice:'win',loop:'run'};
 if(output.result!==expected[mode]||!(output.peak>.03&&output.peak<1))throw Error('Audio or race check failed '+mode);
 console.log(music,JSON.stringify(output));
 if(mode==='dry'||mode==='full'||mode==='practice'){
  const fd=fs.openSync('darkscore/engine/'+mode+'.pcm','w');
  for(let n=0;n<len*192000;n+=1024*1024){
    const s=await page.evaluate(n=>{
       let sub=new Uint8Array(raw.buffer).subarray(n,n+1024*1024),str='';
       for(let i=0;i<sub.length;i+=8192)str+=String.fromCharCode(...sub.subarray(i,i+8192));
       return btoa(str)
    },n);
    fs.writeSync(fd,Buffer.from(s,'base64'))
  }
  fs.closeSync(fd)
 }
}
}finally{await b.close()}
