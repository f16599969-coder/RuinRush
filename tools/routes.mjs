// Sync the two live-engine replays to the first crack in the deck, preserving
// each route's natural timing thereafter. Only one soundtrack is played.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const bin=process.env.FFMPEG||'ffmpeg';
const font=path.resolve(process.env.FONT||'C:/Windows/Fonts/msyhbd.ttc');
const game=path.resolve('preview');
const labels=['左线飞跃    ·    左方向键 + 空格','右线绕行    ·    不操作'];
const colors=['0xffca31','0x69faf0'];
const args=['-y','-loglevel','error','-hide_banner'],fx=[];
for (const [i,name] of ['flight','valley'].entries()){
 const info=JSON.parse(fs.readFileSync('qa/audio-events-'+name+'.json','utf8'));
 const drop=info.entries.find(x=>x[0]==='collapse')[2];
 const file=path.join(game,name+'.mp4');
 args.push('-ss',String(3.2+drop-2.35),'-i',file);
 fx.push('['+i+':v]fps=30,scale=1088:612:flags=lanczos,setsar=1,pad=1088:668:0:56:0x071f24,drawbox=x=0:y=0:w=12:h=56:color='+colors[i]+':t=fill,drawtext=fontfile='+path.basename(font)+":text='"+labels[i]+"':x=31:y=(56-text_h)/2:fontsize=26:fontcolor="+colors[i]+'[v'+i+']')
}
fx.push('[v0][v1]vstack=inputs=2:shortest=1[out]');
args.push('-filter_complex',fx.join(';'),'-map','[out]','-map','0:a','-af','afade=t=in:d=0.15,afade=t=out:st=12.4:d=0.5','-t','12.96','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','19','-c:a','aac','-b:a','160k','-movflags','+faststart',path.join(game,'routes.mp4'));
if(!fs.existsSync(font))throw Error('Set FONT to a Chinese .ttf/.ttc font path');
const result=spawnSync(bin,args,{cwd:path.dirname(font),windowsHide:true,stdio:'inherit'});
if(result.status!==0)throw result.error||Error('Route comparison failed');
console.log('Wrote preview/routes.mp4');
