import fs from 'node:fs';
import {url,launch,watch} from './browser.mjs';
fs.mkdirSync('assets/reflections',{recursive:true});
const b=await launch();
try{
  const page=await b.newPage({viewport:{width:640,height:360}});
  const errors=watch(page);await page.goto(url+'#qa');await page.waitForFunction(()=>!!window.qa);
  const stations=[0,9,18,27,36,44,51,58,64,71,78,86,95,104,113,122,131,140,150,160,170,180,190,200,210,220,230,240,250];
  for(let s=262;s<=1190;s+=16)stations.push(s);
  stations.push(1200);
  const samples=stations.map(s=>[s,false]).concat([936,950,959,975,995,1014,1036,1047,1058,1073,1085].map(s=>[s,true]));
  for(const [d,upper] of samples){
    const encoded=await page.evaluate(([s,u])=>qa.view.capture(s,u),[d,upper]);
    if(errors.length||!encoded.includes('webp'))throw Error('Error capturing '+d+': '+errors);
    fs.writeFileSync('assets/reflections/'+String(d).padStart(3,'0')+(upper?'h':'')+'.webp',Buffer.from(encoded.split(',')[1],'base64'))
  }
  console.log('Captured '+samples.length+' HDR reflection stations')
}finally{await b.close()}
