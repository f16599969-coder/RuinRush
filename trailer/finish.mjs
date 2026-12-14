// node trailer/finish.mjs [path/to/Trailer-Master.wav]
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {ffmpeg,run,probe,thirty,picture} from './ffmpeg.mjs';

const master=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('../darkscore/output/Trailer-Master.wav',import.meta.url));
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const src='work/picture.mp4',out='output';
assert(existsSync(src),'Run node trailer/shoot.mjs movie first');
assert(existsSync(master),'Provide darkscore/output/Trailer-Master.wav or pass its path to node trailer/finish.mjs');
function stereo(a){
  assert.deepEqual([a.channels,+a.sample_rate],[2,48000]);
  thirty(a);
}
function verify(file,fps){
  const {streams:[v,a],format}=probe(file);
  picture(v,fps);stereo(a);thirty(format);
  assert.equal(a.codec_name,'aac');
  if(fps===30)assert.deepEqual([v.profile,v.pix_fmt],['High','yuv420p']);
  // One full decode catches damaged packets and measures decoded AAC including overshoot.
  const log=run(ffmpeg,['-nostdin','-hide_banner','-nostats','-xerror','-err_detect','explode',
    '-i',file,'-map','0:v:0','-map','0:a:0','-af','ebur128=peak=true:framelog=verbose','-f','null','-']);
  const lufs=Number(log.match(/\bI:\s*([-\d.]+) LUFS/)?.[1]);
  const truePeakDBTP=Number(log.match(/Peak:\s*([-\d.]+) dBFS/)?.[1]);
  assert(Number.isFinite(lufs)&&lufs>-35&&Number.isFinite(truePeakDBTP),'Missing or silent EBU reading');
  return {file,bytes:+format.size,seconds:+format.duration,frames:+v.nb_frames,fps,
    video:[v.codec_name,v.width,v.height,v.profile,v.pix_fmt,v.color_space],
    audio:[a.codec_name,+a.sample_rate,a.channels],lufs,truePeakDBTP,decode:'ok'};
}
picture(probe(src).streams[0],60);stereo(probe(master).streams[0]);
mkdirSync(out,{recursive:true});
const report=[];
for(const mobile of [false,true]){
  const file=out+'/RuinRush-Afterdark'+(mobile?'-WeChat':'')+'.mp4',fps=mobile?30:60;
  const video=mobile?['-vf','fps=30,scale=1280:720:flags=lanczos,setsar=1','-c:v','libx264',
    '-pix_fmt','yuv420p','-profile:v','high','-preset','fast','-crf','18.5','-maxrate','5300k',
    '-bufsize','10600k','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709']:['-c:v','copy'];
  let gain=0;
  for(let attempt=0;attempt<3;attempt++){
    run(ffmpeg,['-nostdin','-hide_banner','-v','error','-xerror','-y','-i',src,'-i',master,
      '-map','0:v:0','-map','1:a:0',...video,'-c:a','aac','-b:a',mobile?'160k':'256k',
      '-ar','48000','-ac','2','-af','volume='+gain+'dB','-t','30','-movflags','+faststart',file]);
    const result=verify(file,fps);
    if(result.truePeakDBTP<=-1){report.push({...result,gainDB:gain});break}
    gain=+(gain-result.truePeakDBTP-1.4).toFixed(2);
  }
  assert.equal(report.at(-1)?.file,file,'Unable to retain 1 dBTP headroom for '+file);
}
run(ffmpeg,['-nostdin','-hide_banner','-v','error','-xerror','-y','-ss','28.5','-i',src,
  '-frames:v','1','-q:v','2',out+'/cover.jpg']);
writeFileSync(out+'/QC.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));

