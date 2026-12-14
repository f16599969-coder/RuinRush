// Replays real game input through the same fixed-step simulation, camera, effects and Web Audio graph.
// JPEG frames go straight to ffmpeg, so a preview never leaves thousands of scratch files.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {launch,url,watch} from './browser.mjs';
import {script} from './drive.mjs';
const argv=process.argv.slice(2),high=!argv.includes('low'),mobile=argv.includes('phone');
const fps=Number(process.env.FPS||30),width=mobile?864:Number(process.env.WIDTH||1920),height=mobile?1536:Math.round(width*9/16);
const skim=argv.includes('stills'),check=argv.includes('qa');
const intro=Math.round(3.2*fps)/fps,runTime=high?40.6:41.93,totalFrames=Math.round((runTime+intro+2.22)*fps),total=totalFrames/fps;
const dest=check?'qa':'preview',name=(mobile?'phone-':'')+(high?'flight':'valley');
const ff=process.env.FFMPEG||'ffmpeg';
const actions=script(high),b=await launch();fs.mkdirSync(dest,{recursive:true});
try{
 const page=await b.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
 const errors=watch(page),session=await page.context().newCDPSession(page);
 await page.goto(url+'#qa');await page.waitForFunction(()=>!!window.qa);
 fs.mkdirSync('qa',{recursive:true});
 const sampleFile='qa/audio-'+name+'.pcm';
 if(!skim){
   const info=await page.evaluate(async({actions,total,intro,fps})=>{
     const sampleRate=48000,off=new OfflineAudioContext(2,Math.round(sampleRate*total),sampleRate),audio=qa.makeSound(off);
     await audio.prepare();
     if(!audio.ready)throw new Error('Missing score');
     const entries=[];
     let race=new qa.Race((e,q)=>{audio.event(e,q);entries.push([e,race.d,race.time])});
     audio.clock=intro;race.start();
     let ix=0;
     for(let n=0;n<(total-intro)*fps;n++){
       audio.clock=intro+n/fps;
       while(ix<actions.length&&actions[ix][0]<=race.d)race.input(actions[ix++][1]);
       race.tick(1/fps);audio.update(race)
     }
     let buf=await off.startRendering(),a=buf.getChannelData(0),b=buf.getChannelData(1);
     const pcm=window.audioPCM=new Int16Array(buf.length*2);
     let peak=0;
     for(let i=0;i<buf.length;i++){
       peak=Math.max(peak,Math.abs(a[i]),Math.abs(b[i]));
       pcm[i*2]=Math.round(a[i]*32767);pcm[i*2+1]=Math.round(b[i]*32767)
     }
     return {entries,peak,n:pcm.byteLength}
   },{actions,total,intro,fps});
   console.log('Offline mix peak',info.peak,info.entries.length,'events');
   if(info.peak<.05||info.peak>=1)throw Error('Audio mix out of bounds');
   fs.writeFileSync('qa/audio-events-'+name+'.json',JSON.stringify(info,null,2));
   const fd=fs.openSync(sampleFile,'w');
   for(let n=0;n<info.n;n+=524288){
     let chunk=await page.evaluate(n=>{
       let a=new Uint8Array(window.audioPCM.buffer).subarray(n,n+524288),s='';
       for(let j=0;j<a.length;j+=8192)s+=String.fromCharCode(...a.subarray(j,j+8192));
       return btoa(s)
     },n);
     fs.writeSync(fd,Buffer.from(chunk,'base64'))
   }
   fs.closeSync(fd);
 }
 let movie,done;
 if(!skim){
   movie=spawn(ff,['-y','-hide_banner','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
     '-f','s16le','-ar','48000','-ac','2','-i',sampleFile,'-c:v','libx264','-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
     '-preset','fast','-crf','20','-maxrate',high?'13800k':'8400k','-bufsize',high?'17000k':'10400k','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest',dest+'/'+name+'.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
   done=once(movie,'exit')
 }
 const stills=[-1,12,48,57,91,116,180,215,237,252,264,276,285,302,324,345,360,383,403,421,437,446,450,475,503,524,540,558,586,603,620,645,669,688,708,729,753,774,800,821,847,865,886,899,906,915,926,938,950,957,964,974,985,998,1006,1023,1034,1045,1052,1070,1088,1103,1130,1154,1174,1193,1200];
 let k=0,ix=0,st=Date.now(),begun=false;
 for(let frame=0;frame<totalFrames;frame++){
   if(frame>=Math.round(intro*fps)&&!begun){await page.evaluate(()=>qa.g.start());begun=true}
   let res=await page.evaluate(({fps,actions,ix})=>{
     while(ix<actions.length&&actions[ix][0]<=qa.g.d)qa.g.input(actions[ix++][1]);
     qa.step(1/fps);
     return {ix,d:qa.g.mode==='ready'?-1:qa.g.d,mode:qa.g.mode}
   },{fps,actions,ix});ix=res.ix;
   const still=res.d>=stills[k];
   if(!skim||still){
     let pic=await session.send('Page.captureScreenshot',{format:'jpeg',quality:skim?95:91,fromSurface:true,optimizeForSpeed:true});
     const bytes=Buffer.from(pic.data,'base64');
     if(!skim&&!movie.stdin.write(bytes))await once(movie.stdin,'drain');
     if(still){
       const d=stills[k++];
       if(check||[-1,57,91,285,421,446,524,603,753,886,899,926,950,974,998,1023,1052,1130,1174,1200].includes(d))
         fs.writeFileSync(dest+'/'+name+'-'+(d===-1?'start':String(d).padStart(4,'0'))+'.jpg',bytes)
     }
   }
   if(frame%240===0)console.log(frame+'/'+totalFrames,(Date.now()-st)/1000,'s',res.d.toFixed(1),'m');
 }
 if(!skim){movie.stdin.end();const [code]=await done;if(code)throw Error('ffmpeg '+code)}
 let final=await page.evaluate(()=>qa.status());console.log(final,errors);
 if(errors.length||final.mode!=='win'||final.hits||final.d!==1200||final.drifts!==4||final.perfect!==4||final.upper!==high||final.cleared!==4||final.bullseyes!==4||final.charge!==(high?0:100))throw Error('Recording test failed');
}finally{await b.close()}
