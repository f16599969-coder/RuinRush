import fs from 'node:fs';
import {url,launch,watch} from './browser.mjs';
fs.mkdirSync('qa',{recursive:true});
const b=await launch();
try{
const mobile=process.argv.includes('m');
const page=await b.newPage({viewport:mobile?{width:414,height:896}:{width:1440,height:810},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile});
const errors=watch(page);
await page.goto(url+'#qa');await page.waitForFunction(()=>window.qa!=null,null,{timeout:25000});
const list=process.argv.slice(2).filter(x=>x!=='m');
for(let item of (list.length?list:['-1','61'])){
 const s=Number.parseInt(item);
 let stat=await page.evaluate(({s,item})=>window.qa.snap(s,{upper:item.includes('h'),charge:100,chosen:s>939,drift:item.includes('d')?.96:0,driftDir:-1,angle:item.includes('d')?-.44:0,boost:item.includes('d')?.6:0}),{s,item});
 console.log(item,stat.calls,stat.triangles,stat.res,stat.gpu);
 await page.screenshot({path:'qa/'+(mobile?'m':'s')+item+'.jpg',quality:93});
}
if(errors.length)throw new Error(errors.join(' / '))
}finally{await b.close()}
