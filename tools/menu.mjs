import {url,launch,watch} from './browser.mjs';
import fs from 'node:fs';
const b=await launch();fs.mkdirSync('qa',{recursive:true});
try{
  for(const [w,h,phone] of [[390,844,true],[1440,810,false],[844,390,true]]){
    const page=await b.newPage({viewport:{width:w,height:h},isMobile:phone,hasTouch:phone});
    const errors=watch(page);
    await page.goto(url+'#qa');await page.waitForFunction(()=>!!window.qa);
    for(let t of [0,3.3,6.8,14]){
      await page.evaluate(t=>{qa.snap(-1,{},t);qa.draw()},t);
      await page.screenshot({path:'qa/menu-'+w+'-'+Math.round(t*10)+'.jpg',quality:93})
    }
    if(errors.length)throw Error(errors.join(','));
    await page.close()
  }
}finally{await b.close()}
